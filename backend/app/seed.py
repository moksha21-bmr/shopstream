from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Category, Product, ProductImage

CATEGORIES = [
    {"name": "Electronics", "slug": "electronics"},
    {"name": "Fashion", "slug": "fashion"},
    {"name": "Home & Living", "slug": "home-living"},
    {"name": "Accessories", "slug": "accessories"},
]

# Prices are in paise: 249900 means Rs 2,499
PRODUCTS = [
    {
        "category": "electronics",
        "name": "Wireless Headphones",
        "slug": "wireless-headphones",
        "description": "Over-ear Bluetooth headphones with noise reduction and 30-hour battery life.",
        "price_paise": 249900,
        "compare_at_price_paise": 349900,
        "stock": 25,
        "is_featured": True,
    },
    {
        "category": "electronics",
        "name": "Smart Watch",
        "slug": "smart-watch",
        "description": "Fitness tracking, heart-rate monitor and phone notifications on your wrist.",
        "price_paise": 399900,
        "compare_at_price_paise": 599900,
        "stock": 15,
        "is_featured": True,
    },
    {
        "category": "fashion",
        "name": "Cotton T-Shirt",
        "slug": "cotton-t-shirt",
        "description": "Soft, breathable 100% cotton t-shirt for everyday wear.",
        "price_paise": 59900,
        "stock": 60,
    },
    {
        "category": "fashion",
        "name": "Denim Jacket",
        "slug": "denim-jacket",
        "description": "Classic regular-fit denim jacket with a washed finish.",
        "price_paise": 199900,
        "compare_at_price_paise": 249900,
        "stock": 20,
        "is_featured": True,
    },
    {
        "category": "home-living",
        "name": "Ceramic Mug Set",
        "slug": "ceramic-mug-set",
        "description": "Set of four hand-glazed ceramic mugs, dishwasher safe.",
        "price_paise": 79900,
        "stock": 40,
    },
    {
        "category": "home-living",
        "name": "Desk Lamp",
        "slug": "desk-lamp",
        "description": "Adjustable LED desk lamp with three brightness levels.",
        "price_paise": 129900,
        "stock": 30,
    },
    {
        "category": "accessories",
        "name": "Leather Wallet",
        "slug": "leather-wallet",
        "description": "Slim genuine-leather wallet with six card slots.",
        "price_paise": 89900,
        "compare_at_price_paise": 119900,
        "stock": 50,
    },
    {
        "category": "accessories",
        "name": "Sunglasses",
        "slug": "sunglasses",
        "description": "UV-protected polarised sunglasses with a lightweight frame.",
        "price_paise": 109900,
        "stock": 35,
        "is_featured": True,
    },
]


def seed():
    db = SessionLocal()
    try:
        if db.scalar(select(func.count(Category.id))) > 0:
            print("Database already has data. Nothing to do.")
            return

        categories = {}
        for data in CATEGORIES:
            category = Category(
                name=data["name"],
                slug=data["slug"],
                image_url=f"/images/categories/{data['slug']}.webp",
            )
            db.add(category)
            categories[data["slug"]] = category
        db.flush()  # gives each category its id

        for data in PRODUCTS:
            item = dict(data)
            category = categories[item.pop("category")]
            product = Product(category_id=category.id, **item)
            for position in range(1, 4):
                product.images.append(
                    ProductImage(
                        url=f"/images/products/{product.slug}-{position}.webp",
                        alt=product.name,
                        position=position,
                    )
                )
            db.add(product)

        db.commit()
        print(f"Added {len(CATEGORIES)} categories and {len(PRODUCTS)} products.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()