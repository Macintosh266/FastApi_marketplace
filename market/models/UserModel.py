from decimal import Decimal
from sqlalchemy.sql import expression
from sqlalchemy import BigInteger, ForeignKey, Numeric, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.enums.enum import Language, UserRole, enum_values
from market.models.AbstractModel import Model


class UserModel(Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(255))
    phone_number: Mapped[str | None] = mapped_column(String(32), nullable=True)
    language: Mapped[Language] = mapped_column(
        SAEnum(Language, name="language", values_callable=enum_values),
        default=Language.UZ,
        nullable=False,
    )
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", values_callable=enum_values),
        default=UserRole.USER,
        nullable=False,
    )
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True)
    password: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    market_id: Mapped[int | None] = mapped_column(ForeignKey("markets.id"), nullable=True)
    is_alive: Mapped[bool] = mapped_column(default=True)
    is_banned: Mapped[bool] = mapped_column(default=False)


    addresses: Mapped[list["Address"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    orders: Mapped[list["OrderModel"]] = relationship(back_populates="user")
    feedbacks: Mapped[list["FeedbackModel"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    handled_statistics: Mapped[list["StatisticModel"]] = relationship(
        back_populates="staff"
    )
    market: Mapped["MarketModel | None"] = relationship(back_populates="staff_members")


class Address(Model):
    __tablename__ = "addresses"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    address: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    is_default: Mapped[bool] = mapped_column(default=False, server_default=expression.false())

    user: Mapped["UserModel"] = relationship(back_populates="addresses")
