"""Mahsulot otzivlari (baho + matn) va kommentlari."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from market.database import get_db
from market.enums.enum import UserRole
from market.models import CommentModel, ProductsModel, ReviewModel, UserModel
from market.schemas.review_schema import (
    CommentCreate,
    CommentListResponse,
    CommentOut,
    ReviewCreate,
    ReviewListResponse,
    ReviewOut,
    ReviewSummary,
)
from market.views.deps import get_current_user, get_current_user_optional

router = APIRouter(prefix="/products", tags=["Reviews & Comments"])


async def _get_product(db: AsyncSession, product_id: int) -> ProductsModel:
    product = (
        await db.execute(
            select(ProductsModel).where(
                ProductsModel.id == product_id, ProductsModel.is_active.is_(True)
            )
        )
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mahsulot topilmadi")
    return product


def _can_moderate(user: UserModel | None, product: ProductsModel) -> bool:
    """Boshqalarning otziv/kommentini o'chira oladimi: super_admin yoki shu do'kon xodimi/admini."""
    if user is None:
        return False
    if user.role == UserRole.SUPER_ADMIN:
        return True
    return user.role in (UserRole.STAFF, UserRole.ADMIN) and user.market_id == product.market_id


def _review_out(r: ReviewModel, user: UserModel | None, product: ProductsModel) -> ReviewOut:
    out = ReviewOut.model_validate(r)
    out.can_delete = bool(user and (user.id == r.user_id or _can_moderate(user, product)))
    return out


def _comment_out(c: CommentModel, user: UserModel | None, product: ProductsModel) -> CommentOut:
    out = CommentOut.model_validate(c)
    out.can_delete = bool(user and (user.id == c.user_id or _can_moderate(user, product)))
    return out


@router.get("/{product_id}/reviews", response_model=ReviewListResponse)
async def list_reviews(
    product_id: int,
    current_user: UserModel | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_product(db, product_id)

    rows = (
        await db.execute(
            select(ReviewModel)
            .where(ReviewModel.product_id == product_id)
            .order_by(ReviewModel.created_at.desc())
        )
    ).scalars().unique().all()

    distribution = {s: 0 for s in range(5, 0, -1)}
    for r in rows:
        distribution[r.rating] += 1
    count = len(rows)
    average = round(sum(r.rating for r in rows) / count, 1) if count else 0.0

    items = [_review_out(r, current_user, product) for r in rows]
    mine = next((i for i in items if current_user and i.user.id == current_user.id), None)
    return ReviewListResponse(
        summary=ReviewSummary(average=average, count=count, distribution=distribution),
        mine=mine,
        items=items,
    )


@router.put("/{product_id}/reviews", response_model=ReviewOut)
async def upsert_review(
    product_id: int,
    body: ReviewCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Foydalanuvchining o'z otzivini yaratadi yoki yangilaydi (bitta mahsulotga bitta)."""
    product = await _get_product(db, product_id)
    review = (
        await db.execute(
            select(ReviewModel).where(
                ReviewModel.product_id == product_id, ReviewModel.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if review is None:
        review = ReviewModel(product_id=product_id, user_id=current_user.id)
        db.add(review)
    review.rating = body.rating
    review.title = body.title or None
    review.text = body.text or None
    await db.commit()
    await db.refresh(review)
    return _review_out(review, current_user, product)


@router.delete("/{product_id}/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_review(
    product_id: int,
    review_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_product(db, product_id)
    review = (
        await db.execute(
            select(ReviewModel).where(
                ReviewModel.id == review_id, ReviewModel.product_id == product_id
            )
        )
    ).scalar_one_or_none()
    if not review:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Otziv topilmadi")
    if review.user_id != current_user.id and not _can_moderate(current_user, product):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu otzivni o'chirishga ruxsatingiz yo'q")
    await db.delete(review)
    await db.commit()


@router.get("/{product_id}/comments", response_model=CommentListResponse)
async def list_comments(
    product_id: int,
    limit: int = Query(50, ge=1, le=200),
    current_user: UserModel | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_product(db, product_id)
    total = (
        await db.execute(
            select(func.count()).select_from(CommentModel).where(CommentModel.product_id == product_id)
        )
    ).scalar_one()
    rows = (
        await db.execute(
            select(CommentModel)
            .where(CommentModel.product_id == product_id)
            .order_by(CommentModel.created_at.desc())
            .limit(limit)
        )
    ).scalars().unique().all()
    return CommentListResponse(
        total=total, items=[_comment_out(c, current_user, product) for c in rows]
    )


@router.post("/{product_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
async def create_comment(
    product_id: int,
    body: CommentCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_product(db, product_id)
    comment = CommentModel(product_id=product_id, user_id=current_user.id, text=body.text)
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    return _comment_out(comment, current_user, product)


@router.delete("/{product_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    product_id: int,
    comment_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_product(db, product_id)
    comment = (
        await db.execute(
            select(CommentModel).where(
                CommentModel.id == comment_id, CommentModel.product_id == product_id
            )
        )
    ).scalar_one_or_none()
    if not comment:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Komment topilmadi")
    if comment.user_id != current_user.id and not _can_moderate(current_user, product):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu kommentni o'chirishga ruxsatingiz yo'q")
    await db.delete(comment)
    await db.commit()
