from pydantic import BaseModel, ConfigDict, EmailStr, Field
from datetime import datetime
from typing import Literal

class ImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    url: str
    alt: str
    position: int


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    image_url: str | None


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str
    price_paise: int
    compare_at_price_paise: int | None
    stock: int
    is_featured: bool
    is_active: bool
    model_url: str | None
    category: CategoryOut | None
    images: list[ImageOut]


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    role: str
    email_verified: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = ""
    price_paise: int = Field(gt=0)
    compare_at_price_paise: int | None = Field(default=None, ge=0)
    stock: int = Field(default=0, ge=0)
    category_id: int | None = None
    is_featured: bool = False
    model_url: str | None = None
    image_urls: list[str] = []


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    price_paise: int | None = Field(default=None, gt=0)
    compare_at_price_paise: int | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    category_id: int | None = None
    is_featured: bool | None = None
    is_active: bool | None = None
    model_url: str | None = None


class AddressIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=7, max_length=20)
    line1: str = Field(min_length=1, max_length=255)
    line2: str | None = Field(default=None, max_length=255)
    city: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    postal_code: str = Field(min_length=3, max_length=20)
    country: str = Field(default="India", max_length=100)


class OrderItemIn(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=20)


class OrderCreate(BaseModel):
    items: list[OrderItemIn] = Field(min_length=1, max_length=50)
    shipping_address: AddressIn


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int | None
    product_name: str
    unit_price_paise: int
    quantity: int


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    payment_status: str
    subtotal_paise: int
    discount_paise: int
    shipping_paise: int
    total_paise: int
    shipping_address: dict
    created_at: datetime
    items: list[OrderItemOut]

class PaymentCreate(BaseModel):
    order_id: int


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    provider_order_id: str
    amount_paise: int
    currency: str
    status: str


class PaymentVerify(BaseModel):
    provider_order_id: str = Field(max_length=100)
    provider_payment_id: str = Field(max_length=100)
    signature: str = Field(max_length=200)


class GatewayPay(BaseModel):
    provider_order_id: str = Field(max_length=100)
    method: Literal["card", "upi"]
    card_number: str | None = Field(default=None, max_length=25)
    expiry: str | None = Field(default=None, max_length=5)
    cvv: str | None = Field(default=None, max_length=4)
    upi_id: str | None = Field(default=None, max_length=100)


class GatewayResult(BaseModel):
    success: bool
    provider_order_id: str
    provider_payment_id: str | None = None
    signature: str | None = None
    message: str

class AdminOrderOut(OrderOut):
    customer_email: str
    customer_name: str


class OrderStatusUpdate(BaseModel):
    status: Literal["shipped", "delivered", "cancelled"]