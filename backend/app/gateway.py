import hashlib
import hmac
import re
from datetime import date

from app.config import settings

# Test details shown to the customer on the checkout page
SUCCESS_CARD = "4111111111111111"
DECLINED_CARD = "4000000000000002"
SUCCESS_UPI = "success@shopstream"
FAILURE_UPI = "failure@shopstream"


def sign(provider_order_id: str, provider_payment_id: str) -> str:
    message = f"{provider_order_id}|{provider_payment_id}".encode()
    return hmac.new(
        settings.gateway_secret.encode(), message, hashlib.sha256
    ).hexdigest()


def signature_is_valid(
    provider_order_id: str, provider_payment_id: str, signature: str
) -> bool:
    expected = sign(provider_order_id, provider_payment_id)
    return hmac.compare_digest(expected.encode(), signature.encode())


def expiry_is_valid(expiry: str | None) -> bool:
    if not expiry or not re.fullmatch(r"(0[1-9]|1[0-2])/\d{2}", expiry):
        return False
    month, year = int(expiry[:2]), 2000 + int(expiry[3:])
    today = date.today()
    return (year, month) >= (today.year, today.month)


def evaluate(
    method: str,
    card_number: str | None,
    expiry: str | None,
    cvv: str | None,
    upi_id: str | None,
) -> tuple[bool, str]:
    """Return (success, message) for a test payment."""
    if method == "upi":
        upi = (upi_id or "").strip().lower()
        if upi == SUCCESS_UPI:
            return True, "Payment successful"
        if upi == FAILURE_UPI:
            return False, "Payment declined by the UPI app"
        return False, "Unknown UPI ID. Use one of the test IDs"

    digits = re.sub(r"\D", "", card_number or "")
    if not expiry_is_valid(expiry):
        return False, "Invalid or expired card expiry"
    if not re.fullmatch(r"\d{3,4}", cvv or ""):
        return False, "Invalid CVV"
    if digits == SUCCESS_CARD:
        return True, "Payment successful"
    if digits == DECLINED_CARD:
        return False, "Card declined by the bank"
    return False, "Unknown test card. Use one of the test cards"



def sign_body(body: bytes) -> str:
    return hmac.new(
        settings.gateway_secret.encode(), body, hashlib.sha256
    ).hexdigest()


def body_signature_is_valid(body: bytes, signature: str) -> bool:
    return hmac.compare_digest(sign_body(body).encode(), signature.encode())