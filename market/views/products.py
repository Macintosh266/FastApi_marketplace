from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from market import storage
from market.config import settings
from market.database import get_db
from market.enums.enum import UserRole
from market.models import (
    BrandModel,
    CategoryModel,
    MarketModel,
    ProductImageModel,
    ProductsModel,
    ReviewModel,
    UserModel,
)
from market.schemas.product_schema import (
    ProductCreate,
    ProductListResponse,
    ProductResponse,
    ProductUpdate,
)
from market.views.deps import get_current_user, require_staff, resolve_market_id

router = APIRouter(prefix="/products", tags=["Products"])


async def _validate_refs(
    db: AsyncSession,
    category_id: int | None = None,
    brand_id: int | None = None,
    market_id: int | None = None,
) -> None:
    """Mavjud bo'lmagan category/brand/market ko'rsatilsa 500 o'rniga aniq 400 xato."""
    checks = (
        (category_id, CategoryModel, "Kategoriya topilmadi"),
        (brand_id, BrandModel, "Brend topilmadi"),
        (market_id, MarketModel, "Do'kon topilmadi"),
    )
    for value, model, message in checks:
        if value is None:
            continue
        found = (await db.execute(select(model.id).where(model.id == value))).first()
        if not found:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, message)

async def _attach_ratings(db: AsyncSession, products) -> None:
    """Ro'yxatdagi mahsulotlarga o'rtacha baho va otzivlar sonini bitta so'rov bilan qo'shadi."""
    ids = [p.id for p in products]
    stats = {}
    if ids:
        rows = await db.execute(
            select(ReviewModel.product_id, func.avg(ReviewModel.rating), func.count())
            .where(ReviewModel.product_id.in_(ids))
            .group_by(ReviewModel.product_id)
        )
        stats = {pid: (float(avg), cnt) for pid, avg, cnt in rows.all()}
    for p in products:
        avg, cnt = stats.get(p.id, (0.0, 0))
        p.rating_avg = round(avg, 1)
        p.rating_count = cnt


@router.get("", response_model=ProductListResponse)
async def list_products(
    market_id: int | None = Query(None, gt=0),
    category_id: int | None = Query(None, gt=0),
    brand_id: int | None = Query(None, gt=0),
    search: str | None = Query(None, max_length=255),
    min_price: float | None = Query(None, ge=0),
    max_price: float | None = Query(None, ge=0),
    on_sale: bool = Query(False, description="Faqat chegirmali mahsulotlar"),
    sort_by: str = Query("created_at", pattern="^(price|created_at|name|rating)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Faqat faol (is_active) mahsulotlarni ko'rsatadi — bu ochiq endpoint."""
    query = select(ProductsModel).where(ProductsModel.is_active.is_(True))

    if market_id:
        query = query.where(ProductsModel.market_id == market_id)
    if category_id:
        query = query.where(ProductsModel.category_id == category_id)
    if brand_id:
        query = query.where(ProductsModel.brand_id == brand_id)
    if search:
        like = f"%{search}%"
        query = query.where(
            ProductsModel.name.ilike(like) | ProductsModel.description.ilike(like)
        )
    effective_price = ProductsModel.price * (100 - ProductsModel.discount) / 100
    if on_sale:
        query = query.where(ProductsModel.discount > 0)
    if min_price is not None:
        query = query.where(effective_price >= min_price)
    if max_price is not None:
        query = query.where(effective_price <= max_price)
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "min_price max_price dan katta bo'lishi mumkin emas",
        )

    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()

    rating_sq = (
        select(
            ReviewModel.product_id.label("product_id"),
            func.avg(ReviewModel.rating).label("avg"),
        )
        .group_by(ReviewModel.product_id)
        .subquery()
    )
    order_column = {
        "price": effective_price,
        "name": ProductsModel.name,
        "created_at": ProductsModel.created_at,
        "rating": func.coalesce(rating_sq.c.avg, 0),
    }[sort_by]
    if sort_by == "rating":
        query = query.outerjoin(rating_sq, rating_sq.c.product_id == ProductsModel.id)
    ordering = order_column.desc() if sort_order == "desc" else order_column.asc()
    query = query.order_by(ordering, ProductsModel.id.desc())

    items = (
        await db.execute(query.offset((page - 1) * page_size).limit(page_size))
    ).scalars().all()

    await _attach_ratings(db, items)
    return ProductListResponse(total=total, page=page, page_size=page_size, items=items)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int, db: AsyncSession = Depends(get_db)):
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


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    body: ProductCreate,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    market_id = resolve_market_id(current_user, body.market_id)
    await _validate_refs(db, body.category_id, body.brand_id, market_id)

    exists = (
        await db.execute(
            select(ProductsModel).where(
                ProductsModel.market_id == market_id, ProductsModel.name == body.name
            )
        )
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Bu nomdagi mahsulot bu do'konda allaqachon mavjud"
        )

    product = ProductsModel(
        **body.model_dump(exclude={"market_id"}), market_id=market_id
    )
    db.add(product)
    await db.commit()
    await db.refresh(product)
    return product


async def _get_owned_product(
    product_id: int, current_user: UserModel, db: AsyncSession
) -> ProductsModel:
    product = (
        await db.execute(select(ProductsModel).where(ProductsModel.id == product_id))
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mahsulot topilmadi")
    if (
        current_user.role != UserRole.SUPER_ADMIN
        and product.market_id != current_user.market_id
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu mahsulotga ruxsatingiz yo'q")
    return product


@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: int,
    body: ProductUpdate,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_owned_product(product_id, current_user, db)
    data = body.model_dump(exclude_unset=True)
    for key in ("category_id", "name", "price", "discount", "stock", "is_active"):
        if key in data and data[key] is None:
            del data[key]

    await _validate_refs(db, data.get("category_id"), data.get("brand_id"))
    if "name" in data and data["name"] != product.name:
        clash = (
            await db.execute(
                select(ProductsModel.id).where(
                    ProductsModel.market_id == product.market_id,
                    ProductsModel.name == data["name"],
                    ProductsModel.id != product.id,
                )
            )
        ).first()
        if clash:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Bu nomdagi mahsulot bu do'konda allaqachon mavjud"
            )
    for field, value in data.items():
        setattr(product, field, value)
    await db.commit()
    await db.refresh(product)
    return product


@router.post("/{product_id}/image", response_model=ProductResponse)
async def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    """Mahsulot rasmini yuklash (JPG, PNG, WEBP yoki GIF; hajmi MAX_IMAGE_MB gacha)."""
    product = await _get_owned_product(product_id, current_user, db)

    data, ext = await storage.read_upload(file)

    old = product.image_file_id
    product.image_file_id = await storage.save_product_image(data, ext)
    await db.commit()
    await db.refresh(product)
    storage.delete_product_image(old)
    return product


@router.delete("/{product_id}/image", response_model=ProductResponse)
async def delete_product_image(
    product_id: int,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    """Asosiy rasmni olib tashlash (galereyada boshqa rasm bo'lsa, u asosiy bo'ladi)."""
    product = await _get_owned_product(product_id, current_user, db)
    old = product.image_file_id
    product.image_file_id = None
    if product.extra_images:
        nxt = product.extra_images[0]
        product.image_file_id = nxt.file_id
        product.extra_images.remove(nxt)
    await db.commit()
    await db.refresh(product)
    storage.delete_product_image(old)
    return product


@router.post("/{product_id}/images", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def add_product_image(
    product_id: int,
    file: UploadFile = File(...),
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    """Galereyaga rasm qo'shish (jami MAX_PRODUCT_IMAGES gacha). Birinchi rasm asosiy bo'ladi."""
    product = await _get_owned_product(product_id, current_user, db)
    total = (1 if product.image_file_id else 0) + len(product.extra_images)
    if total >= settings.MAX_PRODUCT_IMAGES:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Bitta mahsulotga ko'pi bilan {settings.MAX_PRODUCT_IMAGES} ta rasm yuklash mumkin",
        )
    data, ext = await storage.read_upload(file)
    name = await storage.save_product_image(data, ext)
    if not product.image_file_id:
        product.image_file_id = name
    else:
        product.extra_images.append(ProductImageModel(file_id=name))
    await db.commit()
    await db.refresh(product)
    return product


@router.delete("/{product_id}/images/{image_id}", response_model=ProductResponse)
async def delete_extra_image(
    product_id: int,
    image_id: int,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_owned_product(product_id, current_user, db)
    image = next((i for i in product.extra_images if i.id == image_id), None)
    if not image:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Rasm topilmadi")
    old = image.file_id
    product.extra_images.remove(image)
    await db.commit()
    await db.refresh(product)
    storage.delete_product_image(old)
    return product


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: int,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    product = await _get_owned_product(product_id, current_user, db)
    product.is_active = False
    await db.commit()


@router.get("/staff/my", response_model=ProductListResponse)
async def get_my_market_products(
    search: str | None = Query(None, max_length=255, description="Mahsulot nomi bo'yicha qidiruv"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    """Xodim/admin uchun — o'z do'konining barcha mahsulotlari (nofaollarni ham)."""
    query = select(ProductsModel)
    if current_user.role != UserRole.SUPER_ADMIN:
        query = query.where(ProductsModel.market_id == current_user.market_id)
    if search:
        query = query.where(ProductsModel.name.ilike(f"%{search.strip()}%"))

    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()
    items = (
        await db.execute(
            query.order_by(ProductsModel.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()
    return ProductListResponse(total=total, page=page, page_size=page_size, items=items)
