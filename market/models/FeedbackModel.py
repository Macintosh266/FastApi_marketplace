from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from market.models.AbstractModel import  Model


class FeedbackModel(Model):
    """Foydalanuvchilarning bot/do'kon haqidagi fikr-mulohazalari (savol, taklif, shikoyat va h.k.)."""

    __tablename__ = "feedbacks"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    text: Mapped[str] = mapped_column(Text)
    is_reviewed: Mapped[bool] = mapped_column(default=False)


    user: Mapped["UserModel"] = relationship(back_populates="feedbacks")
