from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from app import models
from app.database import SessionLocal
from app.main import app

ADDRESS = {
    "full_name": "Test Buyer",
    "phone": "9876543210",
    "line1": "12 Main Road",
    "city": "Vijayawada",
    "state": "Andhra Pradesh",
    "postal_code": "520001",
}


def stock_of(product_id):
    with SessionLocal() as db:
        return db.get(models.Product, product_id).stock


def test_order_uses_the_server_price_and_adds_shipping(
    make_user, auth, make_product, place_order
):
    make_user()
    product_id = make_product(price=50000, stock=5)  # Rs 500
    response = place_order(auth("buyer@example.com"), product_id, quantity=1)
    assert response.status_code == 201
    body = response.json()
    assert body["subtotal_paise"] == 50000
    assert body["shipping_paise"] == 4900  # under Rs 999
    assert body["total_paise"] == 54900
    assert body["payment_status"] == "unpaid"
    assert body["items"][0]["unit_price_paise"] == 50000


def test_big_orders_ship_free(make_user, auth, make_product, place_order):
    make_user()
    product_id = make_product(price=100000, stock=5)  # Rs 1,000
    body = place_order(auth("buyer@example.com"), product_id).json()
    assert body["shipping_paise"] == 0
    assert body["total_paise"] == 100000


def test_the_browser_cannot_set_its_own_price(client, make_user, auth, make_product):
    make_user()
    product_id = make_product(price=50000, stock=5)
    response = client.post(
        "/api/orders",
        headers=auth("buyer@example.com"),
        json={
            "items": [
                {
                    "product_id": product_id,
                    "quantity": 1,
                    "unit_price_paise": 1,
                    "price_paise": 1,
                }
            ],
            "shipping_address": ADDRESS,
        },
    )
    assert response.status_code == 201
    assert response.json()["subtotal_paise"] == 50000


def test_ordering_reduces_stock(make_user, auth, make_product, place_order):
    make_user()
    product_id = make_product(stock=5)
    assert place_order(auth("buyer@example.com"), product_id, 2).status_code == 201
    assert stock_of(product_id) == 3


def test_cannot_order_more_than_is_in_stock(make_user, auth, make_product, place_order):
    make_user()
    product_id = make_product(stock=2)
    response = place_order(auth("buyer@example.com"), product_id, 3)
    assert response.status_code == 409
    assert "Only 2 left" in response.json()["detail"]
    assert stock_of(product_id) == 2


def test_out_of_stock_product_cannot_be_ordered(
    make_user, auth, make_product, place_order
):
    make_user()
    product_id = make_product(stock=0)
    response = place_order(auth("buyer@example.com"), product_id)
    assert response.status_code == 409
    assert "out of stock" in response.json()["detail"]


def test_hidden_product_cannot_be_ordered(make_user, auth, make_product, place_order):
    make_user()
    product_id = make_product(active=False)
    response = place_order(auth("buyer@example.com"), product_id)
    assert response.status_code == 409
    assert "no longer available" in response.json()["detail"]


def test_the_last_item_can_only_be_sold_once(
    make_user, auth, make_product, place_order
):
    make_user(email="a@example.com")
    make_user(email="b@example.com")
    product_id = make_product(stock=1)
    first = place_order(auth("a@example.com"), product_id)
    second = place_order(auth("b@example.com"), product_id)
    assert first.status_code == 201
    assert second.status_code == 409
    assert stock_of(product_id) == 0


def test_simultaneous_orders_never_oversell(make_user, auth, make_product):
    make_user()
    headers = auth("buyer@example.com")
    product_id = make_product(stock=3)

    def attempt(_):
        # Each thread gets its own client, like six separate visitors
        return TestClient(app).post(
            "/api/orders",
            headers=headers,
            json={
                "items": [{"product_id": product_id, "quantity": 1}],
                "shipping_address": ADDRESS,
            },
        ).status_code

    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(attempt, range(6)))

    assert results.count(201) == 3
    assert results.count(409) == 3
    assert stock_of(product_id) == 0


def test_customers_only_see_their_own_orders(
    client, make_user, auth, make_product, place_order
):
    make_user(email="a@example.com")
    make_user(email="b@example.com")
    product_id = make_product(stock=5)
    order_id = place_order(auth("a@example.com"), product_id).json()["id"]

    other = auth("b@example.com")
    assert client.get(f"/api/orders/{order_id}", headers=other).status_code == 404
    assert client.get("/api/orders", headers=other).json() == []

    mine = client.get(f"/api/orders/{order_id}", headers=auth("a@example.com"))
    assert mine.status_code == 200


def test_orders_need_a_login(make_product, place_order):
    product_id = make_product()
    assert place_order({}, product_id).status_code == 401


def test_cancelling_an_unpaid_order_returns_the_stock_and_blocks_payment(
    client, make_user, auth, make_product, place_order
):
    make_user()
    make_user(email="boss@example.com", role="admin")
    product_id = make_product(stock=5)
    buyer = auth("buyer@example.com")
    order_id = place_order(buyer, product_id, 2).json()["id"]
    assert stock_of(product_id) == 3

    response = client.patch(
        f"/api/admin/orders/{order_id}/status",
        headers=auth("boss@example.com"),
        json={"status": "cancelled"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert stock_of(product_id) == 5

    payment = client.post("/api/payments", headers=buyer, json={"order_id": order_id})
    assert payment.status_code == 409


def test_customers_cannot_change_order_status(
    client, make_user, auth, make_product, place_order
):
    make_user()
    buyer = auth("buyer@example.com")
    product_id = make_product(stock=5)
    order_id = place_order(buyer, product_id).json()["id"]
    response = client.patch(
        f"/api/admin/orders/{order_id}/status",
        headers=buyer,
        json={"status": "cancelled"},
    )
    assert response.status_code == 403


def test_an_unpaid_order_cannot_be_shipped(
    client, make_user, auth, make_product, place_order
):
    make_user()
    make_user(email="boss@example.com", role="admin")
    product_id = make_product(stock=5)
    order_id = place_order(auth("buyer@example.com"), product_id).json()["id"]
    response = client.patch(
        f"/api/admin/orders/{order_id}/status",
        headers=auth("boss@example.com"),
        json={"status": "shipped"},
    )
    assert response.status_code == 409