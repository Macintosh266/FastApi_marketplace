"""Sotuv statistikasi — FAQAT admin va super_admin uchun."""
from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from market.database import get_db
from market.enums.enum import UserRole
from market.models import ProductsModel, StatisticModel, UserModel
from market.schemas.statistic_schema import (
    StatisticByProductResponse,
    StatisticResponse,
)
from market.views.deps import require_admin

router = APIRouter(
    prefix="/statistics",
    tags=["Statistics"],
    dependencies=[Depends(require_admin)],
)


def _scope_market_id(current_user: UserModel, requested: int | None) -> int | None:
    """Foydalanuvchi qaysi do'kon statistikasini ko'ra olishini aniqlaydi."""
    if current_user.role == UserRole.SUPER_ADMIN:
        return requested
    if not current_user.market_id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Hisobingiz hech qaysi do'konga bog'lanmagan"
        )
    if requested is not None and requested != current_user.market_id:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Bu do'kon statistikasiga ruxsatingiz yo'q"
        )
    return current_user.market_id


def _base_query(market_id: int | None):
    query = select(StatisticModel)
    if market_id is not None:
        query = query.where(StatisticModel.market_id == market_id)
    return query


@router.get("/all", response_model=list[StatisticResponse])
async def get_all_statistics(
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Statistikalar ro'yxati (eng yangisi birinchi). Admin uchun — faqat o'z do'koni."""
    market_id = _scope_market_id(current_user, None)
    query = (
        _base_query(market_id)
        .order_by(StatisticModel.sold_at.desc(), StatisticModel.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return (await db.execute(query)).scalars().all()


@router.get("/by-product", response_model=StatisticByProductResponse)
async def get_statistics_by_product(
    product_name: str = Query(min_length=1, max_length=255),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Nomi `product_name` ni o'z ichiga olgan BARCHA mahsulotlar bo'yicha statistika."""
    market_id = _scope_market_id(current_user, None)

    product_query = select(ProductsModel.id).where(
        ProductsModel.name.ilike(f"%{product_name}%")
    )
    if market_id is not None:
        product_query = product_query.where(ProductsModel.market_id == market_id)
    product_ids = (await db.execute(product_query)).scalars().all()
    if not product_ids:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mahsulot topilmadi.")

    query = _base_query(market_id).where(StatisticModel.product_id.in_(product_ids))
    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()
    items = (
        await db.execute(
            query.order_by(StatisticModel.sold_at.desc(), StatisticModel.id.desc())
            .offset(offset)
            .limit(limit)
        )
    ).scalars().all()
    return StatisticByProductResponse(items=items, total=total)


@router.post("/by-date", response_model=list[StatisticResponse], include_in_schema=False)
@router.get("/by-date", response_model=list[StatisticResponse])
async def get_statistics_by_date(
    start_date: date,
    end_date: date,
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Berilgan sana oralig'idagi (ikkala chegara ham kiradi, UTC) sotuvlar."""
    if start_date > end_date:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "start_date end_date dan katta bo'lishi mumkin emas"
        )
    market_id = _scope_market_id(current_user, None)

    start_dt = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
    end_dt = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=timezone.utc)

    query = (
        _base_query(market_id)
        .where(StatisticModel.sold_at >= start_dt, StatisticModel.sold_at < end_dt)
        .order_by(StatisticModel.sold_at.desc(), StatisticModel.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return (await db.execute(query)).scalars().all()


@router.post("/by-market", response_model=list[StatisticResponse], include_in_schema=False)
@router.get("/by-market", response_model=list[StatisticResponse])
async def get_statistics_by_market(
    market_id: int = Query(gt=0),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Berilgan do'kon bo'yicha statistika. Admin faqat o'z do'koni uchun ko'ra oladi."""
    scoped = _scope_market_id(current_user, market_id)
    query = (
        _base_query(scoped)
        .order_by(StatisticModel.sold_at.desc(), StatisticModel.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return (await db.execute(query)).scalars().all()
