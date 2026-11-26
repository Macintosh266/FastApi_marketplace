from datetime import datetime
from decimal import Decimal

from sqlalchemy import BigInteger, DateTime, ForeignKey, Numeric, SmallInteger, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.enums.enum import PaymentMethod, PaymentStatus, enum_values
from market.models.AbstractModel import Model


class PaymentModel(Model):
    """Buyurtma to'lovi (har buyurtmaga bitta)."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), unique=True, index=True)
    method: Mapped[PaymentMethod] = mapped_column(
        SAEnum(PaymentMethod, name="payment_method", values_callable=enum_values)
    )
    status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(PaymentStatus, name="payment_status", values_callable=enum_values),
        default=PaymentStatus.PENDING,
        index=True,
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    order: Mapped["OrderModel"] = relationship(back_populates="payment")


class PaymeTransactionModel(Model):
    """Payme Merchant API tranzaksiyasi."""

    __tablename__ = "payme_transactions"

    id: Mapped[int] = mapped_column(primary_key=True)
    payme_id: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    amount: Mapped[int] = mapped_column(BigInteger)
    state: Mapped[int] = mapped_column(SmallInteger, default=1, index=True)
    reason: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    payme_time: Mapped[int] = mapped_column(BigInteger)
    create_time: Mapped[int] = mapped_column(BigInteger)
    perform_time: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    cancel_time: Mapped[int | None] = mapped_column(BigInteger, nullable=True)


class TransferCardModel(Model):
    """Do'konning o'tkazma qabul qiladigan kartasi (bitta qator, id=1)."""

    __tablename__ = "transfer_card"

    id: Mapped[int] = mapped_column(primary_key=True)
    card_number: Mapped[str] = mapped_column(String(16))
    card_holder: Mapped[str | None] = mapped_column(String(60), nullable=True)
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
