from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from market import storage
from market.database import get_db
from market.models import SiteSettingModel, UserModel
from market.models.SiteSettingModel import DEFAULT_BRAND_NAME
from market.schemas.site_schema import SiteResponse, SiteUpdate
from market.views.deps import require_super_admin

router = APIRouter(prefix="/site", tags=["Site"])

_SETTINGS_ID = 1


async def _get_row(db: AsyncSession) -> SiteSettingModel | None:
    return (
        await db.execute(select(SiteSettingModel).where(SiteSettingModel.id == _SETTINGS_ID))
    ).scalar_one_or_none()


async def _get_or_create(db: AsyncSession) -> SiteSettingModel:
    row = await _get_row(db)
    if row:
        return row
    try:
        row = SiteSettingModel(id=_SETTINGS_ID, brand_name=DEFAULT_BRAND_NAME)
        db.add(row)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        row = await _get_row(db)
    return row


@router.get("", response_model=SiteResponse)
async def get_site(db: AsyncSession = Depends(get_db)):
    """Ochiq: sayt nomi va logotipi (hamma sahifada ko'rinadi). Sozlanmagan bo'lsa — standart nom."""
    row = await _get_row(db)
    if not row:
        return SiteResponse(brand_name=DEFAULT_BRAND_NAME, logo=None)
    return row


@router.put("", response_model=SiteResponse)
async def update_site(
    body: SiteUpdate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Sayt nomini o'zgartirish (faqat super admin)."""
    row = await _get_or_create(db)
    row.brand_name = body.brand_name
    await db.commit()
    await db.refresh(row)
    return row


@router.post("/logo", response_model=SiteResponse)
async def upload_logo(
    file: UploadFile = File(...),
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Logotip (emblema): JPG, PNG, WEBP yoki GIF (faqat super admin)."""
    data, ext = await storage.read_upload(file)
    row = await _get_or_create(db)
    old = row.logo
    row.logo = await storage.save_image("site", data, ext)
    await db.commit()
    await db.refresh(row)
    storage.delete_image("site", old)
    return row


@router.delete("/logo", response_model=SiteResponse)
async def delete_logo(
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Logotipni olib tashlash — o'rniga nomning birinchi harfi ko'rsatiladi."""
    row = await _get_or_create(db)
    old = row.logo
    row.logo = None
    await db.commit()
    await db.refresh(row)
    storage.delete_image("site", old)
    return row
