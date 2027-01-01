import json

import pytest

from app import gateway, models
from app.database import SessionLocal

# The expiry is far in the future, so this test never goes out of date
CARD = {
    "method": "card",
    "card_number": "4111 1111 1111 1111",
    "expiry": "12/40",
    "cvv": "123",
}
DECLINED_CARD = {**CARD, "card_number": "4000 0000 0000 0002"}


@pytest.fixture
def buyer_order(make_user, auth, make_product, place_order):
    make_user(email="buyer@example.com")
    headers = auth("buyer@example.com")
    product_id = make_product(price=50000, stock=5)
    order = place_order(headers, product_id).json()
    return headers, order


def create_payment(client, headers, order_id):
    response = client.post("/api/payments", headers=headers, json={"order_id": order_id})
    assert response.status_code == 201, response.text
    return response.json()


def gateway_pay(client, provider_order_id, **details):
    return client.post(
        "/api/sim-gateway/pay",
        json={"provider_order_id": provider_order_id, **details},
    )


def order_state(order_id):
    with SessionLocal() as db:
        order = db.get(models.Order, order_id)
        return order.status, order.payment_status


def test_webhook_settles_the_order_without_the_browser(
    client, buyer_order, sent_emails
):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    assert payment["amount_paise"] == order["total_paise"]

    result = gateway_pay(client, payment["provider_order_id"], **CARD).json()
    assert result["success"] is True

    # The browser never called verify, but the gateway's server called our webhook
    assert order_state(order["id"]) == ("confirmed", "paid")
    assert sent_emails == [order["id"]]


def test_verify_after_the_webhook_changes_nothing_and_sends_no_second_email(
    client, buyer_order, sent_emails
):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    result = gateway_pay(client, payment["provider_order_id"], **CARD).json()

    response = client.post(
        "/api/payments/verify",
        headers=headers,
        json={
            "provider_order_id": result["provider_order_id"],
            "provider_payment_id": result["provider_payment_id"],
            "signature": result["signature"],
        },
    )
    assert response.status_code == 200
    assert response.json()["payment_status"] == "paid"
    assert sent_emails == [order["id"]]


def test_a_forged_signature_cannot_mark_an_order_paid(client, buyer_order, sent_emails):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    response = client.post(
        "/api/payments/verify",
        headers=headers,
        json={
            "provider_order_id": payment["provider_order_id"],
            "provider_payment_id": "sim_pay_fake",
            "signature": "0" * 64,
        },
    )
    assert response.status_code == 400
    assert order_state(order["id"]) == ("pending", "unpaid")
    assert sent_emails == []


def test_a_webhook_with_a_bad_signature_is_refused(client, buyer_order):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    body = json.dumps(
        {
            "event": "payment.captured",
            "provider_order_id": payment["provider_order_id"],
            "provider_payment_id": "sim_pay_x",
            "amount_paise": payment["amount_paise"],
        }
    )
    response = client.post(
        "/api/payments/webhook",
        content=body,
        headers={"X-Gateway-Signature": "bad", "Content-Type": "application/json"},
    )
    assert response.status_code == 400
    assert order_state(order["id"]) == ("pending", "unpaid")


def test_a_signed_webhook_with_the_wrong_amount_is_refused(client, buyer_order):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    body = json.dumps(
        {
            "event": "payment.captured",
            "provider_order_id": payment["provider_order_id"],
            "provider_payment_id": "sim_pay_x",
            "amount_paise": payment["amount_paise"] + 1,
        }
    ).encode()
    response = client.post(
        "/api/payments/webhook",
        content=body,
        headers={
            "X-Gateway-Signature": gateway.sign_body(body),
            "Content-Type": "application/json",
        },
    )
    assert response.status_code == 409
    assert order_state(order["id"]) == ("pending", "unpaid")


def test_a_declined_card_leaves_the_order_unpaid_and_a_retry_gets_a_new_attempt(
    client, buyer_order, sent_emails
):
    headers, order = buyer_order
    first = create_payment(client, headers, order["id"])

    declined = gateway_pay(client, first["provider_order_id"], **DECLINED_CARD).json()
    assert declined["success"] is False
    assert order_state(order["id"]) == ("pending", "unpaid")
    assert sent_emails == []

    # A failed attempt is closed for good
    again = gateway_pay(client, first["provider_order_id"], **CARD)
    assert again.status_code == 409

    second = create_payment(client, headers, order["id"])
    assert second["provider_order_id"] != first["provider_order_id"]
    assert gateway_pay(client, second["provider_order_id"], **CARD).json()["success"]
    assert order_state(order["id"]) == ("confirmed", "paid")


def test_a_paid_order_cannot_be_paid_again(client, buyer_order):
    headers, order = buyer_order
    payment = create_payment(client, headers, order["id"])
    gateway_pay(client, payment["provider_order_id"], **CARD)
    assert order_state(order["id"]) == ("confirmed", "paid")

    response = client.post("/api/payments", headers=headers, json={"order_id": order["id"]})
    assert response.status_code == 409


def test_other_customers_cannot_pay_for_or_verify_someone_elses_order(
    client, make_user, auth, buyer_order
):
    headers, order = buyer_order
    make_user(email="other@example.com")
    other = auth("other@example.com")

    assert (
        client.post("/api/payments", headers=other, json={"order_id": order["id"]}).status_code
        == 404
    )

    payment = create_payment(client, headers, order["id"])
    result = gateway_pay(client, payment["provider_order_id"], **CARD).json()
    steal = client.post(
        "/api/payments/verify",
        headers=other,
        json={
            "provider_order_id": result["provider_order_id"],
            "provider_payment_id": result["provider_payment_id"],
            "signature": result["signature"],
        },
    )
    assert steal.status_code == 404