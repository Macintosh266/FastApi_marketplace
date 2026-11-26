"""Foydalanuvchining saqlangan kartalari (Sozlamalar sahifasi). To'liq karta raqami saqlanmaydi."""
import hashlib
import hmac
import re
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from market.config import settings
from market.database import get_db
from market.models import CardModel, UserModel
from market.schemas.card_schema import CardCreate, CardResponse
from market.views.deps import get_current_user

router = APIRouter(prefix="/users/me/cards", tags=["Cards"])

MAX_CARDS = 5
_EXPIRY_RE = re.compile(r"^(0[1-9]|1[0-2])/(\d{2})$")


def card_brand(number: str) -> str:
    if number.startswith("8600"):
        return "uzcard"
    if number.startswith("9860"):
        return "humo"
    if number.startswith("4"):
        return "visa"
    if re.match(r"^(5[1-5]|2(2[2-9][1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720))", number):
        return "mastercard"
    return "card"


def luhn_ok(number: str) -> bool:
    total = 0
    for i, ch in enumerate(reversed(number)):
        d = int(ch)
        if i % 2:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return total % 10 == 0


def _fingerprint(number: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), number.encode(), hashlib.sha256).hexdigest()


def _clean_number(raw: str) -> str:
    number = re.sub(r"[\s-]", "", raw)
    if not number.isdigit() or len(number) != 16:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Karta raqami 16 ta raqamdan iborat bo'lishi kerak")
    if not luhn_ok(number):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Karta raqami noto'g'ri")
    return number


def _check_expiry(expiry: str | None) -> str | None:
    if not expiry:
        return None
    m = _EXPIRY_RE.match(expiry)
    if not m:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Amal qilish muddati OO/YY ko'rinishida bo'lishi kerak")
    month, year = int(m.group(1)), 2000 + int(m.group(2))
    today = date.today()
    if (year, month) < (today.year, today.month):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kartaning amal qilish muddati tugagan")
    return expiry


@router.get("", response_model=list[CardResponse])
async def list_my_cards(
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(CardModel)
        .where(CardModel.user_id == current_user.id)
        .order_by(CardModel.is_default.desc(), CardModel.id)
    )
    return result.scalars().all()


@router.post("", response_model=CardResponse, status_code=status.HTTP_201_CREATED)
async def add_my_card(
    body: CardCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    number = _clean_number(body.number)
    expiry = _check_expiry(body.expiry)
    holder = " ".join(body.holder.split()).upper() if body.holder else None

    existing = (
        await db.execute(select(CardModel).where(CardModel.user_id == current_user.id))
    ).scalars().all()
    if len(existing) >= MAX_CARDS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Ko'pi bilan {MAX_CARDS} ta karta saqlash mumkin")
    fp = _fingerprint(number)
    if any(c.fingerprint == fp for c in existing):
        raise HTTPException(status.HTTP_409_CONFLICT, "Bu karta allaqachon qo'shilgan")

    card = CardModel(
        user_id=current_user.id,
        brand=card_brand(number),
        last4=number[-4:],
        holder=holder,
        expiry=expiry,
        fingerprint=fp,
        is_default=not existing,
    )
    db.add(card)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Bu karta allaqachon qo'shilgan")
    await db.refresh(card)
    return card


@router.put("/{card_id}/default", response_model=CardResponse)
async def set_default_card(
    card_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cards = (
        await db.execute(select(CardModel).where(CardModel.user_id == current_user.id).with_for_update())
    ).scalars().all()
    target = next((c for c in cards if c.id == card_id), None)
    if not target:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Karta topilmadi")
    for c in cards:
        c.is_default = c.id == card_id
    await db.commit()
    await db.refresh(target)
    return target


@router.delete("/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_card(
    card_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    card = (
        await db.execute(
            select(CardModel).where(CardModel.id == card_id, CardModel.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not card:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Karta topilmadi")
    was_default = card.is_default
    await db.delete(card)
    if was_default:
        nxt = (
            await db.execute(
                select(CardModel)
                .where(CardModel.user_id == current_user.id, CardModel.id != card_id)
                .order_by(CardModel.id.desc())
            )
        ).scalars().first()
        if nxt:
            nxt.is_default = True
    await db.commit()
