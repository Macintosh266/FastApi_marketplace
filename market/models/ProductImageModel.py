from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.models.AbstractModel import Model


class ProductImageModel(Model):
    """Mahsulotning qo'shimcha rasmi (asosiy rasm `products.image_file_id` da qoladi)."""

    __tablename__ = "product_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    file_id: Mapped[str] = mapped_column(String(255))

    product: Mapped["ProductsModel"] = relationship(back_populates="extra_images")
