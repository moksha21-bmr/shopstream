"""Generate clearly labelled demo customers and orders.

Run from the backend folder:
    python -m app.demo_data            create the demo data
    python -m app.demo_data --reset    delete the demo data, then create it again
    python -m app.demo_data --remove   delete the demo data only

Every demo customer has an email ending in @demo.shopstream.example and an
unknown random password, so nobody can log in as one of them.
"""

import random
import secrets
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.engine import make_url

from app.config import settings
from app.database import SessionLocal
from app.models import Order, OrderItem, Payment, Product, User
from app.security import hash_password

DEMO_DOMAIN = "demo.shopstream.example"
IST = timezone(timedelta(hours=5, minutes=30))
SEED = 2026
DAYS = 75
ORDER_COUNT = 260
CUSTOMER_COUNT = 24

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Ishaan", "Rohan", "Karthik", "Sai", "Arjun",
    "Ananya", "Diya", "Priya", "Sneha", "Kavya", "Meera", "Lakshmi", "Divya",
    "Pooja", "Harsha", "Nikhil", "Varun", "Sanjana", "Tejaswi", "Manoj", "Swathi",
]
LAST_NAMES = [
    "Reddy", "Sharma", "Naidu", "Kumar", "Rao", "Iyer",
    "Patel", "Singh", "Gupta", "Nair", "Chowdary", "Verma",
]
STREETS = [
    "MG Road", "Gandhi Nagar", "Temple Street",
    "Lake View Road", "Station Road", "Market Street",
]

# state name: (how common it is, cities)
STATES = {
    "Andhra Pradesh": (30, ["Vijayawada", "Guntur", "Visakhapatnam", "Tirupati", "Nellore"]),
    "Telangana": (15, ["Hyderabad", "Warangal"]),
    "Karnataka": (14, ["Bengaluru", "Mysuru"]),
    "Tamil Nadu": (12, ["Chennai", "Coimbatore"]),
    "Maharashtra": (9, ["Mumbai", "Pune"]),
    "Delhi": (6, ["New Delhi"]),
    "Kerala": (4, ["Kochi"]),
    "Gujarat": (3, ["Ahmedabad"]),
    "West Bengal": (3, ["Kolkata"]),
    "Uttar Pradesh": (2, ["Lucknow"]),
    "Rajasthan": (2, ["Jaipur"]),
}

# Busier in the evening, quiet at night
HOUR_WEIGHTS = [
    1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8,
    8, 7, 6, 6, 7, 8, 10, 12, 12, 9, 5, 2,
]


def random_time(rng: random.Random, now: datetime) -> datetime:
    offsets = list(range(DAYS))
    weights = []
    for d in offsets:
        day = now - timedelta(days=d)
        growth = 1 + 1.5 * (1 - d / DAYS)  # busier in recent days
        weekend = 1.3 if day.weekday() >= 5 else 1.0
        weights.append(growth * weekend)
    d = rng.choices(offsets, weights)[0]
    hour = rng.choices(range(24), HOUR_WEIGHTS)[0]
    moment = (now - timedelta(days=d)).replace(
        hour=hour,
        minute=rng.randint(0, 59),
        second=rng.randint(0, 59),
        microsecond=0,
    )
    if moment > now:
        moment = now - timedelta(minutes=rng.randint(10, 180))
    return moment


def pick_status(rng: random.Random, age_days: int) -> tuple[str, str]:
    """Return (order status, payment status) that fit the order's age."""
    if rng.random() < 0.08:
        return ("cancelled", "unpaid") if age_days > 2 else ("pending", "unpaid")
    if age_days > 7:
        return ("delivered" if rng.random() < 0.9 else "shipped", "paid")
    if age_days > 3:
        return ("shipped" if rng.random() < 0.7 else "delivered", "paid")
    return ("confirmed" if rng.random() < 0.7 else "shipped", "paid")


def remove_demo(db) -> None:
    demo_users = select(User.id).where(User.email.like(f"%@{DEMO_DOMAIN}"))
    demo_orders = select(Order.id).where(Order.user_id.in_(demo_users))
    db.execute(delete(Payment).where(Payment.order_id.in_(demo_orders)))
    db.execute(delete(OrderItem).where(OrderItem.order_id.in_(demo_orders)))
    db.execute(delete(Order).where(Order.user_id.in_(demo_users)))
    db.execute(delete(User).where(User.email.like(f"%@{DEMO_DOMAIN}")))
    db.commit()


def create_demo(db) -> None:
    rng = random.Random(SEED)
    products = db.scalars(select(Product).where(Product.is_active.is_(True))).all()
    if not products:
        print("No products found. Run python -m app.seed first.")
        return
    popularity = [rng.uniform(0.5, 3.0) for _ in products]
    now = datetime.now(IST)
    unusable_hash = hash_password(secrets.token_urlsafe(32))

    # Customers are described first and saved once their first order is known
    state_names = list(STATES)
    state_weights = [STATES[name][0] for name in state_names]
    customers = []
    for i in range(CUSTOMER_COUNT):
        first = FIRST_NAMES[i % len(FIRST_NAMES)]
        last = rng.choice(LAST_NAMES)
        state = rng.choices(state_names, state_weights)[0]
        customers.append(
            {
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}{i + 1}@{DEMO_DOMAIN}",
                "state": state,
                "city": rng.choice(STATES[state][1]),
                "phone": f"90000{i:05d}",
                "line1": f"{rng.randint(1, 99)}, {rng.choice(STREETS)}",
                "postal_code": str(rng.randint(500000, 799999)),
            }
        )

    # A few customers buy a lot, most buy once or twice
    customer_weights = [1 / (i + 1) ** 0.7 for i in range(CUSTOMER_COUNT)]
    plans = [
        (rng.choices(range(CUSTOMER_COUNT), customer_weights)[0], random_time(rng, now))
        for _ in range(ORDER_COUNT)
    ]

    first_order = {}
    for index, moment in plans:
        first_order[index] = min(moment, first_order.get(index, moment))

    users = {}
    for index, started in first_order.items():
        joined = started - timedelta(hours=rng.randint(1, 72))
        customer = customers[index]
        users[index] = User(
            email=customer["email"],
            password_hash=unusable_hash,
            full_name=customer["name"],
            role="customer",
            is_active=True,
            email_verified=True,
            created_at=joined,
            updated_at=joined,
        )
    db.add_all(users.values())
    db.flush()

    orders = []
    references = {}
    for index, moment in sorted(plans, key=lambda plan: plan[1]):
        customer = customers[index]
        wanted = rng.choices([1, 2, 3], [60, 30, 10])[0]
        chosen = []
        while len(chosen) < min(wanted, len(products)):
            product = rng.choices(products, popularity)[0]
            if product not in chosen:
                chosen.append(product)

        items = []
        subtotal = 0
        for product in chosen:
            quantity = rng.choices([1, 2, 3], [75, 20, 5])[0]
            subtotal += product.price_paise * quantity
            items.append(
                OrderItem(
                    product_id=product.id,
                    product_name=product.name,
                    unit_price_paise=product.price_paise,
                    quantity=quantity,
                )
            )
        shipping = 0 if subtotal >= 99900 else 4900
        status, payment_status = pick_status(rng, (now - moment).days)
        reference = (
            f"demo_pay_{rng.getrandbits(48):012x}"
            if payment_status == "paid"
            else None
        )

        order = Order(
            user_id=users[index].id,
            status=status,
            payment_status=payment_status,
            payment_reference=reference,
            subtotal_paise=subtotal,
            discount_paise=0,
            shipping_paise=shipping,
            total_paise=subtotal + shipping,
            shipping_address={
                "full_name": customer["name"],
                "phone": customer["phone"],
                "line1": customer["line1"],
                "line2": None,
                "city": customer["city"],
                "state": customer["state"],
                "postal_code": customer["postal_code"],
                "country": "India",
            },
            items=items,
            created_at=moment,
            updated_at=moment,
        )
        orders.append(order)
        references[id(order)] = reference
    db.add_all(orders)
    db.flush()

    for order in orders:
        reference = references[id(order)]
        if reference:
            db.add(
                Payment(
                    order_id=order.id,
                    provider="simulated",
                    provider_order_id=f"demo_order_{rng.getrandbits(48):012x}",
                    provider_payment_id=reference,
                    amount_paise=order.total_paise,
                    status="paid",
                    method=rng.choice(["card", "upi"]),
                    created_at=order.created_at,
                    updated_at=order.created_at,
                )
            )
    db.commit()

    paid = [order for order in orders if order.payment_status == "paid"]
    revenue = sum(order.subtotal_paise for order in paid)
    print(
        f"Created {len(users)} demo customers and {len(orders)} orders "
        f"({len(paid)} paid, product revenue about Rs {revenue / 100:,.0f})."
    )


def main() -> None:
    args = set(sys.argv[1:])
    target = make_url(settings.database_url)
    print(f"This will change the database '{target.database}' on host '{target.host}'.")
    if input("Type YES to continue: ").strip() != "YES":
        print("Cancelled.")
        return

    with SessionLocal() as db:
        existing = db.scalar(
            select(func.count(User.id)).where(User.email.like(f"%@{DEMO_DOMAIN}"))
        )
        if "--remove" in args:
            remove_demo(db)
            print(f"Removed {existing} demo customers and their orders.")
            return
        if existing and "--reset" not in args:
            print("Demo data already exists. Use --reset to rebuild it.")
            return
        if existing:
            remove_demo(db)
        create_demo(db)


if __name__ == "__main__":
    main()