from sqlalchemy import DateTime
from sqlalchemy.orm import Mapped, mapped_column

from market.database import Base

from datetime import datetime, timezone

def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Model(Base):
    __abstract__ = True

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
        nullable=False
    )
