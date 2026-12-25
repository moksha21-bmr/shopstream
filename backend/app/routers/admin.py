import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import require_admin
from app.models import Category, Order, Product, ProductImage, User
from app.schemas import ProductCreate, ProductOut, ProductUpdate

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)

# Fields that may be left out of an update but can never be set to null
REQUIRED_FIELDS = (
    "name",
    "description",
    "price_paise",
    "stock",
    "is_featured",
    "is_active",
)


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:200] or "product"


def unique_slug(db: Session, name: str) -> str:
    base = slugify(name)
    slug, n = base, 2
    while db.scalar(select(Product.id).where(Product.slug == slug)):
        slug = f"{base}-{n}"
        n += 1
    return slug


def load_product(db: Session, product_id: int) -> Product:
    product = db.scalar(
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.images), selectinload(Product.category))
    )
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    return product


def check_category(db: Session, category_id: int | None):
    if category_id is not None and db.get(Category, category_id) is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Category does not exist")


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    def count(column, *conditions):
        stmt = select(func.count(column))
        if conditions:
            stmt = stmt.where(*conditions)
        return db.scalar(stmt)

    orders = count(Order.id)
    paid_orders = count(Order.id, Order.payment_status == "paid")
    revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total_paise), 0)).where(
            Order.payment_status == "paid"
        )
    )
    active = Product.is_active.is_(True)
    return {
        "products": count(Product.id, active),
        "customers": count(User.id, User.role == "customer"),
        "orders": orders,
        "paid_orders": paid_orders,
        "unpaid_orders": orders - paid_orders,
        "revenue_paise": int(revenue),
        "low_stock_products": count(
            Product.id, active, Product.stock > 0, Product.stock <= 5
        ),
        "out_of_stock_products": count(Product.id, active, Product.stock == 0),
    }


@router.get("/products", response_model=list[ProductOut])
def list_all_products(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Product)
        .options(selectinload(Product.images), selectinload(Product.category))
        .order_by(Product.id)
        .limit(limit)
        .offset(offset)
    )
    return db.scalars(stmt).all()


@router.post(
    "/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED
)
def create_product(data: ProductCreate, db: Session = Depends(get_db)):
    check_category(db, data.category_id)
    product = Product(
        name=data.name.strip(),
        slug=unique_slug(db, data.name),
        description=data.description,
        price_paise=data.price_paise,
        compare_at_price_paise=data.compare_at_price_paise,
        stock=data.stock,
        category_id=data.category_id,
        is_featured=data.is_featured,
        model_url=data.model_url,
    )
    for position, url in enumerate(data.image_urls, start=1):
        product.images.append(
            ProductImage(url=url, alt=product.name, position=position)
        )
    db.add(product)
    db.commit()
    return load_product(db, product.id)


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int, data: ProductUpdate, db: Session = Depends(get_db)
):
    product = load_product(db, product_id)
    changes = data.model_dump(exclude_unset=True)

    for field in REQUIRED_FIELDS:
        if field in changes and changes[field] is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY, f"{field} cannot be null"
            )
    if "category_id" in changes:
        check_category(db, changes["category_id"])

    for field, value in changes.items():
        setattr(product, field, value)
    db.commit()
    return load_product(db, product_id)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_product(product_id: int, db: Session = Depends(get_db)):
    product = load_product(db, product_id)
    product.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)