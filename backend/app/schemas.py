from pydantic import BaseModel, ConfigDict, EmailStr, Field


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