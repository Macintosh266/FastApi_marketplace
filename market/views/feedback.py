from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from market.models import FeedbackModel, UserModel
from market.database import get_db
from market.schemas.feedback_schema import (
    FeedbackCreate,
    FeedbackListResponse,
    FeedbackResponse,
)
from market.views.deps import get_current_user, require_admin

router = APIRouter(prefix="/feedback", tags=["Feedback"])


@router.post("", response_model=FeedbackResponse, status_code=status.HTTP_201_CREATED)
async def create_feedback(
    body: FeedbackCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    feedback = FeedbackModel(user_id=current_user.id, text=body.text)
    db.add(feedback)
    await db.commit()
    await db.refresh(feedback)
    return feedback


@router.get("", response_model=FeedbackListResponse)
async def list_feedback(
    is_reviewed: bool | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    query = select(FeedbackModel)
    if is_reviewed is not None:
        query = query.where(FeedbackModel.is_reviewed == is_reviewed)

    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()
    items = (
        await db.execute(
            query.order_by(FeedbackModel.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()
    return FeedbackListResponse(total=total, page=page, page_size=page_size, items=items)


@router.put("/{feedback_id}/reviewed", response_model=FeedbackResponse)
async def mark_feedback_reviewed(
    feedback_id: int,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    feedback = (
        await db.execute(select(FeedbackModel).where(FeedbackModel.id == feedback_id))
    ).scalar_one_or_none()
    if not feedback:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Fikr-mulohaza topilmadi")
    feedback.is_reviewed = True
    await db.commit()
    await db.refresh(feedback)
    return feedback
