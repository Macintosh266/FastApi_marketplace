from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from market.models.AbstractModel import Model

DEFAULT_BRAND_NAME = "MarketPlace"


class SiteSettingModel(Model):
    """Sayt sozlamalari: bitta qator (id=1)."""

    __tablename__ = "site_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    brand_name: Mapped[str] = mapped_column(String(60), default=DEFAULT_BRAND_NAME)
    logo: Mapped[str | None] = mapped_column(String(255), nullable=True)
