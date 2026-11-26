from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from market.enums.enum import DeliveryType


class StatisticCreate(BaseModel):
    """Sotilgan mahsulot statistikasi yaratish."""

    model_config = ConfigDict(from_attributes=True)

    order_id: int
    order_item_id: int
    market_id: int
    product_id: int
    staff_id: int | None = None

    quantity: int = Field(gt=0)
    price: Decimal = Field(gt=0)
    total_price: Decimal = Field(gt=0)

    delivery_type: DeliveryType


class StatisticResponse(BaseModel):
    """Sotuv statistikasi response."""

    model_config = ConfigDict(from_attributes=True)

    id: int

    order_id: int
    order_item_id: int
    market_id: int
    product_id: int
    staff_id: int | None

    quantity: int
    price: Decimal
    total_price: Decimal

    delivery_type: DeliveryType
    sold_at: datetime


class StatisticListResponse(BaseModel):
    """Sotuv statistikalar ro'yxati."""

    items: list[StatisticResponse]
    total: int


class StatisticByProductResponse(BaseModel):
    """Berilgan mahsulot bo'yicha statistikalar ro'yxati."""

    items: list[StatisticResponse]
    total: int