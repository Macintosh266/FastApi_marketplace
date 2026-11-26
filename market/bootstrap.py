import logging

from sqlalchemy import select

from market.config import settings
from market.database import async_session_maker
from market.enums.enum import UserRole
from market.models import UserModel
from market.security import hash_password

logger = logging.getLogger(__name__)


async def ensure_super_admin() -> None:
    """.env da SUPER_ADMIN_EMAIL/PASSWORD berilgan bo'lsa, birinchi super adminni yaratadi."""
    if not (settings.SUPER_ADMIN_EMAIL and settings.SUPER_ADMIN_PASSWORD):
        return
    email = settings.SUPER_ADMIN_EMAIL.strip().lower()
    async with async_session_maker() as db:
        existing = (
            await db.execute(select(UserModel).where(UserModel.email == email))
        ).scalar_one_or_none()
        if existing:
            if existing.role != UserRole.SUPER_ADMIN:
                logger.warning("SUPER_ADMIN_EMAIL mavjud foydalanuvchiga tegishli, lekin roli super_admin emas")
            return
        db.add(
            UserModel(
                full_name="Super Admin",
                email=email,
                password=await hash_password(settings.SUPER_ADMIN_PASSWORD),
                role=UserRole.SUPER_ADMIN,
            )
        )
        await db.commit()
        logger.info("Super admin yaratildi: %s", email)
