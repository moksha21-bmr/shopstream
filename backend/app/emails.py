import logging
import smtplib
import threading
from datetime import datetime
from email.message import EmailMessage
from html import escape
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.config import settings
from app.database import SessionLocal
from app.models import Order, User

logger = logging.getLogger("shopstream.emails")

OUTBOX_DIR = Path(__file__).resolve().parent.parent / "outbox"


def rupees(paise: int) -> str:
    """Format paise as rupees with Indian digit grouping (4,99,800)."""
    whole, _, fraction = f"{paise / 100:.2f}".partition(".")
    if len(whole) > 3:
        head, tail = whole[:-3], whole[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        whole = ",".join(groups + [tail])
    return f"₹{whole}" + ("" if fraction == "00" else f".{fraction}")


def send_email(to: str, subject: str, text: str, html: str) -> None:
    message = EmailMessage()
    message["From"] = settings.email_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(text)
    message.add_alternative(html, subtype="html")

    if settings.email_backend == "smtp":
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.starttls()
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(message)
        return

    # Default: write the email to the outbox folder so it can be read locally
    OUTBOX_DIR.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    (OUTBOX_DIR / f"{stamp}.eml").write_bytes(bytes(message))
    (OUTBOX_DIR / f"{stamp}.html").write_text(html, encoding="utf-8")
    logger.info("Email to %s written to the outbox: %s", to, subject)


def build_confirmation(order: Order, user: User) -> tuple[str, str, str]:
    address = order.shipping_address
    address_lines = [
        address.get("full_name"),
        address.get("line1"),
        address.get("line2"),
        f"{address.get('city')}, {address.get('state')} {address.get('postal_code')}",
        address.get("country"),
        f"Phone: {address.get('phone')}",
    ]
    address_lines = [line for line in address_lines if line]

    first_name = user.full_name.split(" ")[0]
    subject = f"Order #{order.id} confirmed - ShopStream"
    shipping = "Free" if order.shipping_paise == 0 else rupees(order.shipping_paise)

    # Plain-text version
    item_lines = "\n".join(
        f"  {item.product_name} x {item.quantity}   "
        f"{rupees(item.unit_price_paise * item.quantity)}"
        for item in order.items
    )
    text = (
        f"Hi {first_name},\n\n"
        f"Thank you for your order. We have received your payment.\n\n"
        f"Order #{order.id}\n{item_lines}\n\n"
        f"Subtotal: {rupees(order.subtotal_paise)}\n"
        f"Shipping: {shipping}\n"
        f"Total: {rupees(order.total_paise)}\n\n"
        f"Shipping to:\n" + "\n".join(f"  {line}" for line in address_lines) + "\n\n"
        f"- The ShopStream team\n"
    )

    # HTML version. Everything that came from a customer is escaped.
    cell = "padding:8px 0;border-bottom:1px solid #e2e8f0;"
    rows = "".join(
        f'<tr><td style="{cell}">{escape(item.product_name)} '
        f'<span style="color:#64748b;">x {item.quantity}</span></td>'
        f'<td style="{cell}text-align:right;">'
        f"{rupees(item.unit_price_paise * item.quantity)}</td></tr>"
        for item in order.items
    )
    address_html = "<br>".join(escape(line) for line in address_lines)
    html = f"""<!doctype html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <div style="background:#0f172a;color:#ffffff;padding:20px 24px;border-radius:12px 12px 0 0;">
      <span style="font-size:22px;font-weight:bold;">ShopStream</span>
    </div>
    <div style="background:#ffffff;padding:24px;border-radius:0 0 12px 12px;">
      <h1 style="margin:0 0 8px;font-size:22px;">Thank you for your order, {escape(first_name)}!</h1>
      <p style="margin:0 0 20px;color:#475569;">
        We have received your payment for order <strong>#{order.id}</strong>.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        {rows}
        <tr><td style="padding-top:12px;color:#64748b;">Subtotal</td>
            <td style="padding-top:12px;text-align:right;">{rupees(order.subtotal_paise)}</td></tr>
        <tr><td style="color:#64748b;">Shipping</td>
            <td style="text-align:right;">{shipping}</td></tr>
        <tr><td style="padding-top:8px;font-weight:bold;font-size:16px;">Total</td>
            <td style="padding-top:8px;text-align:right;font-weight:bold;font-size:16px;">{rupees(order.total_paise)}</td></tr>
      </table>
      <h2 style="margin:24px 0 8px;font-size:16px;">Shipping to</h2>
      <p style="margin:0;color:#475569;line-height:1.5;font-size:14px;">{address_html}</p>
      <p style="margin:24px 0 0;color:#94a3b8;font-size:12px;">
        This is a demo store. No real payment was taken.
      </p>
    </div>
  </div>
</body>
</html>"""
    return subject, text, html


def send_order_confirmation(order_id: int) -> None:
    # A failed email must never break a payment, so every error is caught here
    db = SessionLocal()
    try:
        order = db.scalar(
            select(Order)
            .where(Order.id == order_id)
            .options(selectinload(Order.items))
        )
        if order is None:
            return
        user = db.get(User, order.user_id)
        subject, text, html = build_confirmation(order, user)
        send_email(user.email, subject, text, html)
    except Exception:
        logger.exception("Could not send the confirmation for order %s", order_id)
    finally:
        db.close()


def send_order_confirmation_async(order_id: int) -> None:
    """Send in the background so the customer's request is not kept waiting."""
    threading.Thread(
        target=send_order_confirmation, args=(order_id,), daemon=True
    ).start()