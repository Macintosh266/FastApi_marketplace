from decimal import Decimal
from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.enums.enum import DeliveryType, OrderStatus, enum_values
from market.models.AbstractModel import  Model


class OrderModel(Model):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[OrderStatus] = mapped_column(
        SAEnum(OrderStatus, name="order_status", values_callable=enum_values),
        default=OrderStatus.NEW,
        index=True,
    )
    delivery_type: Mapped[DeliveryType] = mapped_column(
        SAEnum(DeliveryType, name="delivery_type", values_callable=enum_values)
    )
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    phone: Mapped[str] = mapped_column(String(32))
    total_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)


    user: Mapped["UserModel"] = relationship(back_populates="orders")
    items: Mapped[list["OrderItemModel"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )
    statistics: Mapped[list["StatisticModel"]] = relationship(back_populates="order")
    payment: Mapped["PaymentModel | None"] = relationship(
        back_populates="order", uselist=False, lazy="selectin", cascade="all, delete-orphan"
    )


class OrderItemModel(Model):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    quantity: Mapped[int] = mapped_column(default=1)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2))


    order: Mapped["OrderModel"] = relationship(back_populates="items")
    product: Mapped["ProductsModel"] = relationship(back_populates="order_items")
    statistic: Mapped["StatisticModel | None"] = relationship(
        back_populates="order_item", uselist=False
    )
