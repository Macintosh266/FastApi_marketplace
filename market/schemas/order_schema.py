from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from market.enums.enum import DeliveryType, OrderStatus, PaymentMethod, PaymentStatus
from market.schemas.user_schema import PHONE_PATTERN


class OrderItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(1, ge=1, le=999)


class OrderCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    items: list[OrderItemCreate] = Field(min_length=1, max_length=100)
    delivery_type: DeliveryType
    address: str | None = Field(None, max_length=500)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)
    phone: str | None = Field(None, pattern=PHONE_PATTERN)
    payment_method: PaymentMethod = PaymentMethod.CASH

    @model_validator(mode="after")
    def delivery_needs_location(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("latitude va longitude birga berilishi kerak")
        if self.delivery_type == DeliveryType.DELIVERY:
            has_point = self.latitude is not None and self.longitude is not None
            if not self.address and not has_point:
                raise ValueError("Yetkazib berish uchun manzil yoki lokatsiya kerak")
        return self


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    quantity: int
    price: float


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    method: PaymentMethod
    status: PaymentStatus
    amount: float
    paid_at: datetime | None = None


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    status: OrderStatus
    delivery_type: DeliveryType
    address: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    phone: str
    total_price: float
    created_at: datetime
    items: list[OrderItemResponse]
    payment: PaymentOut | None = None


class OrderListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[OrderResponse]


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
