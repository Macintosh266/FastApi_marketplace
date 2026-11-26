from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ProductCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    market_id: int | None = Field(None, gt=0)
    category_id: int = Field(gt=0)
    brand_id: int | None = Field(None, gt=0)
    name: str = Field(min_length=2, max_length=255)
    description: str | None = Field(None, max_length=5000)
    price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    discount: Decimal = Field(0, ge=0, le=100, max_digits=5, decimal_places=2)
    image_file_id: str | None = Field(None, max_length=255)
    stock: int = Field(0, ge=0)
    is_active: bool = True


class ProductUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    category_id: int | None = Field(None, gt=0)
    brand_id: int | None = Field(None, gt=0)
    name: str | None = Field(None, min_length=2, max_length=255)
    description: str | None = Field(None, max_length=5000)
    price: Decimal | None = Field(None, gt=0, max_digits=12, decimal_places=2)
    discount: Decimal | None = Field(None, ge=0, le=100, max_digits=5, decimal_places=2)
    image_file_id: str | None = Field(None, max_length=255)
    stock: int | None = Field(None, ge=0)
    is_active: bool | None = None


class ExtraImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    file_id: str


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    market_id: int
    category_id: int
    brand_id: int | None = None
    name: str
    description: str | None = None
    price: float
    discount: float = 0
    final_price: float
    image_file_id: str | None = None
    extra_images: list[ExtraImageOut] = []
    stock: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    rating_avg: float = 0
    rating_count: int = 0


class ProductListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[ProductResponse]
