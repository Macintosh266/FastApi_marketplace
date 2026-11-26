from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from market import storage
from market.database import get_db
from market.enums.enum import UserRole
from market.models import BrandModel, CategoryModel, MarketModel, ProductsModel, UserModel
from market.schemas.catalog_schema import (
    BrandCreate,
    BrandResponse,
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    MarketAddressUpdate,
    MarketCreate,
    MarketNameUpdate,
    MarketResponse,
    MarketUpdate,
)
from market.views.deps import require_admin, require_super_admin

router = APIRouter(tags=["Catalog"])

async def _get_or_404(db: AsyncSession, model, obj_id: int, message: str):
    obj = (await db.execute(select(model).where(model.id == obj_id))).scalar_one_or_none()
    if not obj:
        raise HTTPException(status.HTTP_404_NOT_FOUND, message)
    return obj


@router.get("/categories", response_model=list[CategoryResponse])
async def list_categories(db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(CategoryModel))).scalars().all()


@router.post(
    "/categories",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_category(
    body: CategoryCreate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    if body.parent_id:
        parent = (
            await db.execute(
                select(CategoryModel).where(CategoryModel.id == body.parent_id)
            )
        ).scalar_one_or_none()
        if not parent:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "parent_id topilmadi")

    category = CategoryModel(**body.model_dump())
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return category


@router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: int,
    body: CategoryUpdate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    category = (
        await db.execute(select(CategoryModel).where(CategoryModel.id == category_id))
    ).scalar_one_or_none()
    if not category:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kategoriya topilmadi")
    if body.parent_id is not None:
        current_id: int | None = body.parent_id
        seen: set[int] = set()
        while current_id is not None:
            if current_id == category_id:
                raise HTTPException(
                    status.HTTP_400_BAD_REQUEST,
                    "Kategoriya o'zining ota-kategoriyasi (yoki avlodi) bo'la olmaydi",
                )
            if current_id in seen:
                break
            seen.add(current_id)
            parent = (
                await db.execute(
                    select(CategoryModel).where(CategoryModel.id == current_id)
                )
            ).scalar_one_or_none()
            if parent is None:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "parent_id topilmadi")
            current_id = parent.parent_id
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(category, field, value)
    await db.commit()
    await db.refresh(category)
    return category


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: int,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    category = (
        await db.execute(select(CategoryModel).where(CategoryModel.id == category_id))
    ).scalar_one_or_none()
    if not category:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kategoriya topilmadi")
    in_use = (
        await db.execute(
            select(ProductsModel.id).where(ProductsModel.category_id == category_id).limit(1)
        )
    ).first()
    has_children = (
        await db.execute(
            select(CategoryModel.id).where(CategoryModel.parent_id == category_id).limit(1)
        )
    ).first()
    if in_use or has_children:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Kategoriyada mahsulotlar yoki ichki kategoriyalar bor — avval ularni ko'chiring",
        )
    old_sticker = category.sticker
    await db.delete(category)
    await db.commit()
    storage.delete_image("categories", old_sticker)


@router.post("/categories/{category_id}/sticker", response_model=CategoryResponse)
async def upload_category_sticker(
    category_id: int,
    file: UploadFile = File(...),
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Kategoriya stikeri (JPG, PNG, WEBP yoki GIF; shaffof PNG/WEBP tavsiya etiladi)."""
    category = await _get_or_404(db, CategoryModel, category_id, "Kategoriya topilmadi")
    data, ext = await storage.read_upload(file)
    old = category.sticker
    category.sticker = await storage.save_image("categories", data, ext)
    await db.commit()
    await db.refresh(category)
    storage.delete_image("categories", old)
    return category


@router.delete("/categories/{category_id}/sticker", response_model=CategoryResponse)
async def delete_category_sticker(
    category_id: int,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    category = await _get_or_404(db, CategoryModel, category_id, "Kategoriya topilmadi")
    old = category.sticker
    category.sticker = None
    await db.commit()
    await db.refresh(category)
    storage.delete_image("categories", old)
    return category


@router.get("/brands", response_model=list[BrandResponse])
async def list_brands(db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(BrandModel))).scalars().all()


@router.post("/brands", response_model=BrandResponse, status_code=status.HTTP_201_CREATED)
async def create_brand(
    body: BrandCreate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    exists = (
        await db.execute(select(BrandModel).where(BrandModel.name == body.name))
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bu nomdagi brend allaqachon mavjud")
    brand = BrandModel(**body.model_dump())
    db.add(brand)
    await db.commit()
    await db.refresh(brand)
    return brand


@router.delete("/brands/{brand_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_brand(
    brand_id: int,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    brand = (
        await db.execute(select(BrandModel).where(BrandModel.id == brand_id))
    ).scalar_one_or_none()
    if not brand:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brend topilmadi")
    await db.execute(
        update(ProductsModel).where(ProductsModel.brand_id == brand_id).values(brand_id=None)
    )
    old_image = brand.image
    await db.delete(brand)
    await db.commit()
    storage.delete_image("brands", old_image)


@router.post("/brands/{brand_id}/image", response_model=BrandResponse)
async def upload_brand_image(
    brand_id: int,
    file: UploadFile = File(...),
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Brend rasmi / logotipi (JPG, PNG, WEBP yoki GIF)."""
    brand = await _get_or_404(db, BrandModel, brand_id, "Brend topilmadi")
    data, ext = await storage.read_upload(file)
    old = brand.image
    brand.image = await storage.save_image("brands", data, ext)
    await db.commit()
    await db.refresh(brand)
    storage.delete_image("brands", old)
    return brand


@router.delete("/brands/{brand_id}/image", response_model=BrandResponse)
async def delete_brand_image(
    brand_id: int,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    brand = await _get_or_404(db, BrandModel, brand_id, "Brend topilmadi")
    old = brand.image
    brand.image = None
    await db.commit()
    await db.refresh(brand)
    storage.delete_image("brands", old)
    return brand


@router.get("/markets", response_model=list[MarketResponse])
async def list_markets(db: AsyncSession = Depends(get_db)):
    return (
        await db.execute(select(MarketModel).where(MarketModel.is_active.is_(True)))
    ).scalars().all()


@router.get("/markets/all", response_model=list[MarketResponse])
async def list_all_markets(
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Boshqaruv uchun: nofaol do'konlar ham ko'rinadi (qayta yoqish uchun)."""
    query = select(MarketModel).order_by(MarketModel.id)
    if current_user.role != UserRole.SUPER_ADMIN:
        query = query.where(MarketModel.id == current_user.market_id)
    return (await db.execute(query)).scalars().all()


@router.post("/markets", response_model=MarketResponse, status_code=status.HTTP_201_CREATED)
async def create_market(
    body: MarketCreate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    exists = (
        await db.execute(select(MarketModel).where(MarketModel.name == body.name))
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Bu nomdagi do'kon allaqachon mavjud"
        )

    await _ensure_billz_shop_free(db, body.billz_shop_id)
    market = MarketModel(**body.model_dump())
    db.add(market)
    await db.commit()
    await db.refresh(market)
    return market


async def _ensure_billz_shop_free(
    db: AsyncSession, billz_shop_id: str | None, exclude_market_id: int | None = None
) -> None:
    if not billz_shop_id:
        return
    query = select(MarketModel.id).where(MarketModel.billz_shop_id == billz_shop_id)
    if exclude_market_id is not None:
        query = query.where(MarketModel.id != exclude_market_id)
    if (await db.execute(query)).first():
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Bu billz_shop_id boshqa do'konga biriktirilgan"
        )


async def _get_market_for_admin(
    market_id: int, current_user: UserModel, db: AsyncSession
) -> MarketModel:
    if current_user.role == UserRole.ADMIN and current_user.market_id != market_id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu do'konga ruxsatingiz yo'q")
    market = (
        await db.execute(select(MarketModel).where(MarketModel.id == market_id))
    ).scalar_one_or_none()
    if not market:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Do'kon topilmadi")
    return market


@router.put("/markets/{market_id}", response_model=MarketResponse)
async def update_market(
    market_id: int,
    body: MarketUpdate,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    market = await _get_market_for_admin(market_id, current_user, db)

    data = body.model_dump(exclude_unset=True)
    if current_user.role == UserRole.ADMIN:
        data.pop("billz_shop_id", None)
        data.pop("billz_secret_key", None)
    for key in ("name", "address", "is_active"):
        if key in data and data[key] is None:
            del data[key]
    if "name" in data and data["name"] != market.name:
        clash = (
            await db.execute(
                select(MarketModel.id).where(
                    MarketModel.name == data["name"], MarketModel.id != market_id
                )
            )
        ).first()
        if clash:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Bu nomdagi do'kon allaqachon mavjud"
            )
    if data.get("billz_shop_id"):
        await _ensure_billz_shop_free(db, data["billz_shop_id"], exclude_market_id=market_id)
    for field, value in data.items():
        setattr(market, field, value)
    await db.commit()
    await db.refresh(market)
    return market


@router.put("/markets/{market_id}/name", response_model=MarketResponse)
async def update_market_name(
    market_id: int,
    body: MarketNameUpdate,
    current_user: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Do'kon nomini o'zgartirish — faqat super_admin (nom noyob bo'lishi shart)."""
    exists = (
        await db.execute(
            select(MarketModel).where(
                MarketModel.name == body.name, MarketModel.id != market_id
            )
        )
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Bu nomdagi do'kon allaqachon mavjud"
        )

    market = (
        await db.execute(select(MarketModel).where(MarketModel.id == market_id))
    ).scalar_one_or_none()
    if not market:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Do'kon topilmadi")

    market.name = body.name
    await db.commit()
    await db.refresh(market)
    return market


@router.put("/markets/{market_id}/address", response_model=MarketResponse)
async def update_market_address(
    market_id: int,
    body: MarketAddressUpdate,
    current_user: UserModel = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Do'kon manzilini o'zgartirish — admin faqat o'z do'koni uchun."""
    market = await _get_market_for_admin(market_id, current_user, db)
    market.address = body.address
    await db.commit()
    await db.refresh(market)
    return market
