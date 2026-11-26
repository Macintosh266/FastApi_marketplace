"""Auth va ruxsat tekshirish uchun umumiy dependencylar."""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from market.database import get_db
from market.enums.enum import UserRole
from market.models import UserModel
from market.security import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

CREDENTIALS_EXCEPTION = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Token yaroqsiz yoki muddati o'tgan",
    headers={"WWW-Authenticate": "Bearer"},
)


async def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> UserModel:
    if not token:
        raise CREDENTIALS_EXCEPTION
    try:
        user_id = decode_token(token, expected_type="access")
    except JWTError:
        raise CREDENTIALS_EXCEPTION

    user = (
        await db.execute(select(UserModel).where(UserModel.id == user_id))
    ).scalar_one_or_none()
    if user is None:
        raise CREDENTIALS_EXCEPTION
    if user.is_banned or not user.is_alive:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hisobingiz bloklangan")
    return user


async def get_current_user_optional(
    token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> UserModel | None:
    if not token:
        return None
    try:
        return await get_current_user(token, db)
    except HTTPException:
        return None


def require_roles(*roles: UserRole):
    """Berilgan rollardan birida bo'lishni talab qiluvchi dependency yaratadi."""

    async def checker(current_user: UserModel = Depends(get_current_user)) -> UserModel:
        if current_user.role not in roles:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Bu amal uchun ruxsatingiz yo'q"
            )
        return current_user

    return checker


require_staff = require_roles(UserRole.STAFF, UserRole.ADMIN, UserRole.SUPER_ADMIN)
require_admin = require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
require_super_admin = require_roles(UserRole.SUPER_ADMIN)


def resolve_market_id(current_user: UserModel, requested_market_id: int | None) -> int:
    """STAFF/ADMIN: har doim o'z market_id'si ishlatiladi (frontend qiymati e'tiborsiz)."""
    if current_user.role == UserRole.SUPER_ADMIN:
        if not requested_market_id:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "super_admin uchun market_id ko'rsatilishi shart",
            )
        return requested_market_id
    if not current_user.market_id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Hisobingiz hech qaysi do'konga bog'lanmagan"
        )
    return current_user.market_id
