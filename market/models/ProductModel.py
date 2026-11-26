from decimal import ROUND_HALF_UP, Decimal
from sqlalchemy import CheckConstraint, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.models.AbstractModel import Model


class ProductsModel(Model):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("stock >= 0", name="ck_products_stock_non_negative"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    market_id: Mapped[int] = mapped_column(ForeignKey("markets.id"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    brand_id: Mapped[int | None] = mapped_column(ForeignKey("brands.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(255), index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    discount: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=0, server_default="0")
    image_file_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    stock: Mapped[int] = mapped_column(default=0)
    is_active: Mapped[bool] = mapped_column(default=True)
    billz_product_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)


    market: Mapped["MarketModel"] = relationship(back_populates="products")
    category: Mapped["CategoryModel"] = relationship(back_populates="products")
    brand: Mapped["BrandModel | None"] = relationship(back_populates="products")
    order_items: Mapped[list["OrderItemModel"]] = relationship(back_populates="product")
    statistics: Mapped[list["StatisticModel"]] = relationship(back_populates="product")
    extra_images: Mapped[list["ProductImageModel"]] = relationship(
        back_populates="product",
        lazy="selectin",
        cascade="all, delete-orphan",
        order_by="ProductImageModel.id",
    )

    @property
    def final_price(self) -> Decimal:
        """Chegirma hisobga olingan narx (xaridor to'laydigan narx)."""
        discount = self.discount or Decimal(0)
        return (self.price * (Decimal(100) - discount) / Decimal(100)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
