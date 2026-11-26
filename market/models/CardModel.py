from sqlalchemy import Boolean, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from market.models.AbstractModel import Model


class CardModel(Model):
    """Foydalanuvchining saqlangan to'lov kartasi."""

    __tablename__ = "user_cards"
    __table_args__ = (UniqueConstraint("user_id", "fingerprint", name="uq_card_user_fingerprint"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    brand: Mapped[str] = mapped_column(String(16))
    last4: Mapped[str] = mapped_column(String(4))
    holder: Mapped[str | None] = mapped_column(String(60), nullable=True)
    expiry: Mapped[str | None] = mapped_column(String(5), nullable=True)
    fingerprint: Mapped[str] = mapped_column(String(64))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
