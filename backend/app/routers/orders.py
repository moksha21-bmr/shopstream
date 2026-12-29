from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from app import realtime
from app.database import get_db
from app.deps import get_current_user
from app.models import Order, OrderItem, Product, User
from app.schemas import OrderCreate, OrderOut

router = APIRouter(prefix="/orders", tags=["orders"])

FREE_SHIPPING_OVER_PAISE = 99900  # orders of Rs 999 or more ship free
SHIPPING_FEE_PAISE = 4900  # otherwise Rs 49


def load_order(db: Session, order_id: int) -> Order | None:
    return db.scalar(
        select(Order)
        .where(Order.id == order_id)
        .options(selectinload(Order.items))
    )


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    data: OrderCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Merge repeated products into a single line
    wanted: dict[int, int] = {}
    for line in data.items:
        wanted[line.product_id] = wanted.get(line.product_id, 0) + line.quantity

    # Lock these product rows until we commit, so two buyers
    # cannot both take the last item. Sorting by id avoids deadlocks.
    products = db.scalars(
        select(Product)
        .where(Product.id.in_(list(wanted)))
        .order_by(Product.id)
        .with_for_update()
    ).all()
    by_id = {product.id: product for product in products}

    # Check everything first, before changing anything
    for product_id, quantity in wanted.items():
        product = by_id.get(product_id)
        if product is None or not product.is_active:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "A product in your cart is no longer available",
            )
        if product.stock == 0:
            raise HTTPException(
                status.HTTP_409_CONFLICT, f"{product.name} is out of stock"
            )
        if product.stock < quantity:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Only {product.stock} left of {product.name}",
            )

    # Build the order using the database prices
    subtotal = 0
    order_items = []
    for product_id, quantity in wanted.items():
        product = by_id[product_id]
        product.stock -= quantity
        subtotal += product.price_paise * quantity
        order_items.append(
            OrderItem(
                product_id=product.id,
                product_name=product.name,
                unit_price_paise=product.price_paise,
                quantity=quantity,
            )
        )

    shipping = 0 if subtotal >= FREE_SHIPPING_OVER_PAISE else SHIPPING_FEE_PAISE
    order = Order(
        user_id=user.id,
        subtotal_paise=subtotal,
        discount_paise=0,
        shipping_paise=shipping,
        total_paise=subtotal + shipping,
        shipping_address=data.shipping_address.model_dump(),
        items=order_items,
    )
    db.add(order)
    db.commit()
    realtime.manager.publish(
        "admin", {"type": "orders.changed", "order_id": order.id}
    )
    return load_order(db, order.id)


@router.get("", response_model=list[OrderOut])
def my_orders(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = (
        select(Order)
        .where(Order.user_id == user.id)
        .options(selectinload(Order.items))
        .order_by(Order.id.desc())
    )
    return db.scalars(stmt).all()


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = load_order(db, order_id)
    if order is None or order.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order