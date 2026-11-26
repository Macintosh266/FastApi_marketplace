from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.models.AbstractModel import Model


class BrandModel(Model):
    """Mahsulot brendi (ishlab chiqaruvchi/savdo belgisi)."""

    __tablename__ = "brands"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True)
    image: Mapped[str | None] = mapped_column(String(255), nullable=True)


    products: Mapped[list["ProductsModel"]] = relationship(back_populates="brand")
