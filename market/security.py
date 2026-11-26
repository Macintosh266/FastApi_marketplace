"""Parol hashlash va JWT token yordamchilari."""
from datetime import datetime, timedelta, timezone

import bcrypt
from fastapi.concurrency import run_in_threadpool
from jose import JWTError, jwt

from market.config import settings

_DUMMY_HASH = bcrypt.hashpw(b"dummy-password", bcrypt.gensalt()).decode()


def _hash(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode()


def _verify(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


async def hash_password(password: str) -> str:
    return await run_in_threadpool(_hash, password)


async def verify_password(plain: str, hashed: str | None) -> bool:
    ok = await run_in_threadpool(_verify, plain, hashed or _DUMMY_HASH)
    return ok and hashed is not None


def create_token(user_id: int, token_type: str, expires_delta: timedelta) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_access_token(user_id: int) -> str:
    return create_token(
        user_id, "access", timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )


def create_refresh_token(user_id: int) -> str:
    return create_token(
        user_id, "refresh", timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )


def decode_token(token: str, expected_type: str) -> int:
    """Token to'g'ri bo'lsa user_id qaytaradi, aks holda JWTError ko'taradi."""
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    if payload.get("type") != expected_type:
        raise JWTError("Token turi noto'g'ri")
    try:
        return int(payload["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise JWTError("Token ichida foydalanuvchi yo'q") from exc
