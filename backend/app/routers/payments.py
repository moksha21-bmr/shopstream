import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app import gateway
from app.database import get_db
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


@router.post("", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def create_payment(
    data: PaymentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = get_own_order(db, data.order_id, user)
    if order.payment_status == "paid":
        raise HTTPException(status.HTTP_409_CONFLICT, "This order is already paid")

    # Reuse a payment that is still waiting, so repeat clicks do not pile up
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
            return order  # a repeat of a request we already handled
        raise HTTPException(status.HTTP_409_CONFLICT, "Payment already completed")

    if not gateway.signature_is_valid(
        data.provider_order_id, data.provider_payment_id, data.signature
    ):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid payment signature")
    if payment.amount_paise != order.total_paise:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Payment amount does not match the order"
        )

    payment.status = "paid"
    payment.provider_payment_id = data.provider_payment_id
    order.payment_status = "paid"
    order.status = "confirmed"
    order.payment_reference = data.provider_payment_id
    db.commit()
    return get_own_order(db, order.id, user)


@gateway_router.post("/pay", response_model=GatewayResult)
def gateway_pay(data: GatewayPay, db: Session = Depends(get_db)):
    """Stands in for the payment company's server (like Razorpay's checkout)."""
    payment = db.scalar(
        select(Payment).where(
            Payment.provider_order_id == data.provider_order_id,
            Payment.provider == "simulated",
        )
    )
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown payment order")
    if payment.status == "paid":
        raise HTTPException(status.HTTP_409_CONFLICT, "Already paid")

    success, message = gateway.evaluate(
        data.method, data.card_number, data.expiry, data.cvv, data.upi_id
    )
    if not success:
        return GatewayResult(
            success=False,
            provider_order_id=payment.provider_order_id,
            message=message,
        )

    provider_payment_id = f"sim_pay_{secrets.token_hex(8)}"
    return GatewayResult(
        success=True,
        provider_order_id=payment.provider_order_id,
        provider_payment_id=provider_payment_id,
        signature=gateway.sign(payment.provider_order_id, provider_payment_id),
        message=message,
    )