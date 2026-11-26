from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from market.database import get_db
from market.enums.enum import UserRole
from market.models import Address, MarketModel, UserModel
from market.schemas.user_schema import (
    AddressCreate,
    AddressUpdate,
    AddressResponse,
    UserBanUpdate,
    UserListResponse,
    UserResponse,
    UserRoleUpdate,
    UserUpdate,
    EmailChangeRequest,
)
from market.security import verify_password
from market.views.deps import get_current_user, require_admin

router = APIRouter(prefix="/users", tags=["Users"])


@router.put("/me", response_model=UserResponse)
async def update_me(
    body: UserUpdate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = body.model_dump(exclude_unset=True)
    phone = data.get("phone_number")
    if phone and phone != current_user.phone_number:
        taken = (
            await db.execute(
                select(UserModel.id).where(
                    UserModel.phone_number == phone, UserModel.id != current_user.id
                )
            )
        ).first()
        if taken:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Bu telefon raqami allaqachon ishlatilmoqda"
            )
    for field, value in data.items():
        if value is None and field in ("full_name", "language"):
            continue
        setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.put("/me/email", response_model=UserResponse)
async def update_email(
    body: EmailChangeRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """O'zingizning email manzilingizni yangilash (joriy parolni tasdiqlash shart)."""
    if not await verify_password(body.password, current_user.password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Parol xato")

    new_email = body.new_email.strip().lower()
    existing = (
        await db.execute(
            select(UserModel.id).where(
                UserModel.email == new_email, UserModel.id != current_user.id
            )
        )
    ).first()
    if existing:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Bu email manzil allaqachon ishlatilmoqda"
        )
    current_user.email = new_email
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.get("/me/addresses", response_model=list[AddressResponse])
async def list_my_addresses(
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Address)
        .where(Address.user_id == current_user.id)
        .order_by(Address.is_default.desc(), Address.id)
    )
    return result.scalars().all()


@router.post(
    "/me/addresses",
    response_model=AddressResponse,
    status_code=status.HTTP_201_CREATED,
)
async def add_my_address(
    body: AddressCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    has_any = (
        await db.execute(
            select(Address.id).where(Address.user_id == current_user.id).limit(1)
        )
    ).first()
    address = Address(user_id=current_user.id, is_default=has_any is None, **body.model_dump())
    db.add(address)
    await db.commit()
    await db.refresh(address)
    return address


@router.put("/me/addresses/{address_id}", response_model=AddressResponse)
async def update_my_address(
    address_id: int,
    body: AddressUpdate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Manzil matnini va/yoki xaritadagi nuqtasini o'zgartirish (faqat o'zingizniki)."""
    address = (
        await db.execute(
            select(Address).where(
                Address.id == address_id, Address.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not address:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Manzil topilmadi")
    data = body.model_dump(exclude_unset=True)
    if data.get("address") is None:
        data.pop("address", None)
    for field, value in data.items():
        setattr(address, field, value)
    await db.commit()
    await db.refresh(address)
    return address


@router.put("/me/addresses/{address_id}/default", response_model=AddressResponse)
async def set_default_address(
    address_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Manzilni "asosiy" qilish: foydalanuvchida faqat bitta asosiy manzil bo'ladi."""
    addresses = (
        await db.execute(
            select(Address).where(Address.user_id == current_user.id).with_for_update()
        )
    ).scalars().all()
    target = next((a for a in addresses if a.id == address_id), None)
    if not target:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Manzil topilmadi")
    for a in addresses:
        a.is_default = a.id == address_id
    await db.commit()
    await db.refresh(target)
    return target


@router.delete("/me/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_address(
    address_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    address = (
        await db.execute(
            select(Address).where(
                Address.id == address_id, Address.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not address:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Manzil topilmadi")
    was_default = address.is_default
    await db.delete(address)
    if was_default:
        rest = (
            await db.execute(
                select(Address)
                .where(Address.user_id == current_user.id, Address.id != address_id)
                .order_by(Address.id.desc())
            )
        ).scalars().all()
        successor = next((a for a in rest if a.latitude is not None), rest[0] if rest else None)
        if successor:
            successor.is_default = True
    await db.commit()


def _check_admin_scope(current_user: UserModel, target: UserModel) -> None:
    """ADMIN faqat o'z do'koniga bog'langan foydalanuvchilar ustida ishlay oladi."""
    if current_user.role == UserRole.ADMIN and (
        not current_user.market_id or target.market_id != current_user.market_id
    ):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Bu foydalanuvchiga ruxsatingiz yo'q"
        )


@router.get("", response_model=UserListResponse)
async def list_users(
    search: str | None = Query(None, max_length=255),
    role: UserRole | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Admin/super_admin: foydalanuvchilar ro'yxati. Admin faqat o'z do'koni xodimlarini ko'radi."""
    query = select(UserModel)
    if current_user.role == UserRole.ADMIN:
        if not current_user.market_id:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Hisobingiz hech qaysi do'konga bog'lanmagan"
            )
        query = query.where(UserModel.market_id == current_user.market_id)
    if role:
        query = query.where(UserModel.role == role)
    if search:
        like = f"%{search}%"
        query = query.where(
            UserModel.full_name.ilike(like)
            | UserModel.email.ilike(like)
            | UserModel.phone_number.ilike(like)
        )

    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()
    items = (
        await db.execute(query.offset((page - 1) * page_size).limit(page_size))
    ).scalars().all()

    return UserListResponse(total=total, page=page, page_size=page_size, items=items)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = (
        await db.execute(select(UserModel).where(UserModel.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Foydalanuvchi topilmadi")
    _check_admin_scope(current_user, user)
    return user


@router.put("/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: int,
    body: UserRoleUpdate,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Faqat super_admin rol o'zgartira oladi (admin o'ziga yoki boshqalarga admin/super_admin bera olmasligi kerak — privilege escalation'ning oldini olish uchun)."""
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Faqat super_admin rolni o'zgartira oladi"
        )
    user = (
        await db.execute(select(UserModel).where(UserModel.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Foydalanuvchi topilmadi")

    if user.id == current_user.id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "O'z rolingizni o'zgartira olmaysiz"
        )

    if body.role in (UserRole.STAFF, UserRole.ADMIN):
        if not body.market_id:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "staff/admin uchun market_id ko'rsatilishi shart"
            )
        market = (
            await db.execute(select(MarketModel.id).where(MarketModel.id == body.market_id))
        ).first()
        if not market:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Do'kon topilmadi")
        user.market_id = body.market_id
    else:
        user.market_id = None
    user.role = body.role
    await db.commit()
    await db.refresh(user)
    return user


@router.put("/{user_id}/ban", response_model=UserResponse)
async def set_user_ban(
    user_id: int,
    body: UserBanUpdate,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = (
        await db.execute(select(UserModel).where(UserModel.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Foydalanuvchi topilmadi")
    _check_admin_scope(current_user, user)
    if user.id == current_user.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "O'zingizni bloklay olmaysiz")

    user.is_banned = body.is_banned
    await db.commit()
    await db.refresh(user)
    return user
