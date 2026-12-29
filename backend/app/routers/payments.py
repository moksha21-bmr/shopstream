import json
import logging
import secrets
import time

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    Header,
    HTTPException,
    Request,
    status,
)
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app import emails, gateway, realtime
from app.database import SessionLocal, get_db
from app.deps import get_current_user
from app.models import Order, Payment, User
from app.schemas import (
    GatewayPay,
    GatewayResult,
    OrderOut,
    PaymentCreate,
    PaymentOut,
    PaymentVerify,
)

logger = logging.getLogger("shopstream.payments")

router = APIRouter(prefix="/payments", tags=["payments"])
gateway_router = APIRouter(prefix="/sim-gateway", tags=["simulated gateway"])


def get_own_order(db: Session, order_id: int, user: User) -> Order:
    order = db.scalar(
        select(Order)
        .where(Order.id == order_id)
        .options(selectinload(Order.items))
    )
    # Someone else's order looks exactly like a missing one
    if order is None or order.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


def settle_payment(
    db: Session, payment: Payment, order: Order, provider_payment_id: str
) -> None:
    """Mark a payment and its order as paid.

    The caller must already hold the lock on the payment row, so this runs
    only once per payment, and so does the email sent from here."""
    order_id = order.id
    payment.status = "paid"
    payment.provider_payment_id = provider_payment_id
    payment.failure_reason = None
    order.payment_status = "paid"
    order.status = "confirmed"
    order.payment_reference = provider_payment_id
    db.commit()
    emails.send_order_confirmation_async(order_id)
    realtime.publish_order_update(order)

@router.post("", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def create_payment(
    data: PaymentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = get_own_order(db, data.order_id, user)
    if order.payment_status == "paid":
        raise HTTPException(status.HTTP_409_CONFLICT, "This order is already paid")
    
    if order.status == "cancelled":
        raise HTTPException(status.HTTP_409_CONFLICT, "This order was cancelled")

    # Reuse an attempt that is still waiting, so repeat clicks do not pile up.
    # A failed attempt is closed for good, so a retry gets a fresh one.
    payment = db.scalar(
        select(Payment)
        .where(
            Payment.order_id == order.id,
            Payment.status == "created",
            Payment.amount_paise == order.total_paise,
        )
        .order_by(Payment.id.desc())
    )
    if payment is None:
        payment = Payment(
            order_id=order.id,
            provider="simulated",
            provider_order_id=f"sim_order_{secrets.token_hex(8)}",
            amount_paise=order.total_paise,
        )
        db.add(payment)
        db.commit()
        db.refresh(payment)
    return payment


@router.post("/verify", response_model=OrderOut)
def verify_payment(
    data: PaymentVerify,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Lock this payment row so two simultaneous requests cannot both process it
    payment = db.scalar(
        select(Payment)
        .where(Payment.provider_order_id == data.provider_order_id)
        .with_for_update()
    )
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found")
    order = get_own_order(db, payment.order_id, user)

    if payment.status == "paid":
        if payment.provider_payment_id == data.provider_payment_id:
            return order  # already handled, for example by the webhook
        raise HTTPException(status.HTTP_409_CONFLICT, "Payment already completed")
    if payment.status == "failed":
        raise HTTPException(status.HTTP_409_CONFLICT, "This payment attempt failed")

    if not gateway.signature_is_valid(
        data.provider_order_id, data.provider_payment_id, data.signature
    ):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid payment signature")
    if payment.amount_paise != order.total_paise:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Payment amount does not match the order"
        )

    settle_payment(db, payment, order, data.provider_payment_id)
    return get_own_order(db, order.id, user)


def process_webhook(db: Session, body: bytes, signature: str) -> dict:
    """Handle a message that the gateway's server sends to ours."""
    if not gateway.body_signature_is_valid(body, signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook signature")

    try:
        event = json.loads(body)
        event_type = event["event"]
        provider_order_id = event["provider_order_id"]
    except (ValueError, KeyError, TypeError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook payload")

    if event_type != "payment.captured":
        return {"status": "ignored"}

    provider_payment_id = event.get("provider_payment_id")
    if not provider_payment_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook payload")

    payment = db.scalar(
        select(Payment)
        .where(Payment.provider_order_id == provider_order_id)
        .with_for_update()
    )
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found")
    if payment.status == "paid":
        return {"status": "already_processed"}
    if payment.status != "created":
        return {"status": "ignored"}

    order = db.get(Order, payment.order_id)
    if (
        event.get("amount_paise") != payment.amount_paise
        or payment.amount_paise != order.total_paise
    ):
        raise HTTPException(status.HTTP_409_CONFLICT, "Payment amount mismatch")

    settle_payment(db, payment, order, provider_payment_id)
    return {"status": "processed"}


@router.post("/webhook")
async def payment_webhook(
    request: Request,
    x_gateway_signature: str = Header(default=""),
    db: Session = Depends(get_db),
):
    # The signature covers the exact raw bytes, so read them before parsing
    body = await request.body()
    return await run_in_threadpool(
        process_webhook, db, body, x_gateway_signature
    )


def send_webhook(
    provider_order_id: str, provider_payment_id: str, amount_paise: int
) -> None:
    """Stands in for the gateway's server calling ours after a payment."""
    time.sleep(1.5)  # real gateways call back a moment after the payment
    body = json.dumps(
        {
            "event": "payment.captured",
            "provider_order_id": provider_order_id,
            "provider_payment_id": provider_payment_id,
            "amount_paise": amount_paise,
        }
    ).encode()
    db = SessionLocal()
    try:
        process_webhook(db, body, gateway.sign_body(body))
    except HTTPException as exc:
        logger.warning("Webhook for %s rejected: %s", provider_order_id, exc.detail)
    finally:
        db.close()


@gateway_router.post("/pay", response_model=GatewayResult)
def gateway_pay(
    data: GatewayPay,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Stands in for the payment company's server (like Razorpay's checkout)."""
    payment = db.scalar(
        select(Payment).where(
            Payment.provider_order_id == data.provider_order_id,
            Payment.provider == "simulated",
        )
    )
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown payment order")
    if payment.status != "created":
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This payment attempt is already closed"
        )

    provider_order_id = payment.provider_order_id
    amount_paise = payment.amount_paise

    success, message = gateway.evaluate(
        data.method, data.card_number, data.expiry, data.cvv, data.upi_id
    )
    payment.method = data.method

    if not success:
        payment.status = "failed"
        payment.failure_reason = message
        db.commit()
        return GatewayResult(
            success=False, provider_order_id=provider_order_id, message=message
        )

    db.commit()
    provider_payment_id = f"sim_pay_{secrets.token_hex(8)}"
    # The gateway now tells our server about the payment, whatever the
    # customer's browser does next
    background_tasks.add_task(
        send_webhook, provider_order_id, provider_payment_id, amount_paise
    )
    return GatewayResult(
        success=True,
        provider_order_id=provider_order_id,
        provider_payment_id=provider_payment_id,
        signature=gateway.sign(provider_order_id, provider_payment_id),
        message=message,
    )