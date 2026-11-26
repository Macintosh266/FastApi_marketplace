from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from market.config import settings
from market.database import get_db
from market.enums.enum import UserRole
from market.models import UserModel
from market.schemas.user_schema import (
    AccessTokenResponse,
    ChangePasswordRequest,
    LoginResponse,
    RefreshRequest,
    UserCreate,
    UserResponse,
)
from market.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from market.views.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
async def register(user: UserCreate, db: AsyncSession = Depends(get_db)):
    """Ro'yxatdan o'tish. Har doim oddiy USER roli bilan yaratiladi."""
    email = user.email.lower()

    existing = (
        await db.execute(
            select(UserModel).where(
                (UserModel.email == email)
                | (UserModel.phone_number == user.phone_number)
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Bu email yoki telefon raqami bilan foydalanuvchi allaqachon mavjud",
        )

    db_user = UserModel(
        full_name=user.full_name,
        email=email,
        phone_number=user.phone_number,
        password=await hash_password(user.password),
        language=user.language,
        role=UserRole.USER,
    )
    db.add(db_user)
    await db.commit()
    await db.refresh(db_user)
    return db_user


@router.post("/login", response_model=LoginResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """OAuth2 form: `username` maydoniga email kiritiladi."""
    email = form_data.username.strip().lower()
    user = (
        await db.execute(select(UserModel).where(UserModel.email == email))
    ).scalar_one_or_none()

    password_ok = await verify_password(
        form_data.password, user.password if user else None
    )
    if not user or not password_ok:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Email yoki parol xato",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.is_banned or not user.is_alive:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Hisobingiz bloklangan")

    return LoginResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user,
    )


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    credentials_exception = HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Token yaroqsiz",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        user_id = decode_token(body.refresh_token, expected_type="refresh")
    except JWTError:
        raise credentials_exception

    user = (
        await db.execute(select(UserModel).where(UserModel.id == user_id))
    ).scalar_one_or_none()
    if user is None or user.is_banned or not user.is_alive:
        raise credentials_exception

    return AccessTokenResponse(
        access_token=create_access_token(user.id),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout")
async def logout(current_user: UserModel = Depends(get_current_user)):
    """Stateless JWT: serverda saqlanadigan sessiya yo'q, shuning uchun bu yerda qiladigan ishimiz yo'q — client tokenlarni o'chirishi kerak."""
    return {"message": "Muvaffaqiyatli tizimdan chiqildi"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: UserModel = Depends(get_current_user)):
    return current_user


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not await verify_password(body.old_password, current_user.password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Eski parol xato")

    current_user.password = await hash_password(body.new_password)
    await db.commit()
    return {"message": "Parol muvaffaqiyatli o'zgartirildi"}
