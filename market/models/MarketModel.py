from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.models.AbstractModel import Model


class MarketModel(Model):
    __tablename__ = "markets"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True)
    address: Mapped[str] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(default=True)
    billz_shop_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    billz_secret_key: Mapped[str | None] = mapped_column(String(512), nullable=True)


    products: Mapped[list["ProductsModel"]] = relationship(back_populates="market")
    statistics: Mapped[list["StatisticModel"]] = relationship(back_populates="market")
    staff_members: Mapped[list["UserModel"]] = relationship(back_populates="market")
