from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from market.database import get_db
from market.config import settings
from market.enums.enum import OrderStatus, PaymentMethod, PaymentStatus, UserRole
from market.models import (
    OrderItemModel,
    OrderModel,
    PaymentModel,
    ProductsModel,
    StatisticModel,
    TransferCardModel,
    UserModel,
)
from market.schemas.order_schema import (
    OrderCreate,
    OrderListResponse,
    OrderResponse,
    OrderStatusUpdate,
)
from market.views.deps import get_current_user, require_staff

router = APIRouter(prefix="/orders", tags=["Orders"])

_ALLOWED_TRANSITIONS: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.NEW: {OrderStatus.CONFIRMED, OrderStatus.CANCELED},
    OrderStatus.CONFIRMED: {OrderStatus.DELIVERING, OrderStatus.CANCELED},
    OrderStatus.DELIVERING: {OrderStatus.DONE, OrderStatus.CANCELED},
    OrderStatus.DONE: set(),
    OrderStatus.CANCELED: set(),
}


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: OrderCreate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Buyurtma yaratish: barcha mahsulotlar bitta do'konga tegishli bo'lishi, zaxirada yetarli bo'lishi kerak."""
    if body.payment_method == PaymentMethod.PAYME and not settings.payme_enabled:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payme orqali to'lash hozircha ulanmagan")
    if body.payment_method == PaymentMethod.CARD:
        has_card = (await db.execute(select(TransferCardModel.id))).first()
        if not has_card:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kartaga o'tkazma hozircha sozlanmagan")

    phone = body.phone or current_user.phone_number
    if not phone:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Telefon raqami kerak (profilda yo'q bo'lsa, buyurtmada ko'rsating)",
        )

    product_ids = [item.product_id for item in body.items]
    products = {
        p.id: p
        for p in (
            await db.execute(
                select(ProductsModel)
                .where(ProductsModel.id.in_(product_ids))
                .order_by(ProductsModel.id)
                .with_for_update()
            )
        ).scalars()
    }

    market_id: int | None = None
    order_items: list[OrderItemModel] = []
    total_price = 0

    for item in body.items:
        product = products.get(item.product_id)
        if not product or not product.is_active:
            raise HTTPException(
                status.HTTP_404_NOT_FOUND, f"Mahsulot topilmadi: id={item.product_id}"
            )
        if market_id is None:
            market_id = product.market_id
        elif product.market_id != market_id:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Bitta buyurtmadagi barcha mahsulotlar bitta do'konga tegishli bo'lishi kerak",
            )
        if product.stock < item.quantity:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                f"'{product.name}' dan faqat {product.stock} dona qoldi",
            )
        product.stock -= item.quantity
        unit_price = product.final_price
        total_price += unit_price * item.quantity
        order_items.append(
            OrderItemModel(
                product_id=product.id, quantity=item.quantity, price=unit_price
            )
        )

    order = OrderModel(
        user_id=current_user.id,
        delivery_type=body.delivery_type,
        address=body.address,
        latitude=body.latitude,
        longitude=body.longitude,
        phone=phone,
        total_price=total_price,
        items=order_items,
        payment=PaymentModel(
            method=body.payment_method,
            status=PaymentStatus.PENDING,
            amount=total_price,
        ),
    )

    db.add(order)
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order


@router.get("", response_model=OrderListResponse)
async def list_orders_for_staff(
    order_status: OrderStatus | None = Query(None, alias="status"),
    order_id: int | None = Query(None, ge=1),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    """Boshqaruv uchun buyurtmalar ro'yxati (yangilari birinchi)."""
    conditions = []
    if current_user.role != UserRole.SUPER_ADMIN:
        if not current_user.market_id:
            return OrderListResponse(total=0, page=page, page_size=page_size, items=[])
        conditions.append(
            select(OrderItemModel.id)
            .join(ProductsModel, ProductsModel.id == OrderItemModel.product_id)
            .where(
                OrderItemModel.order_id == OrderModel.id,
                ProductsModel.market_id == current_user.market_id,
            )
            .exists()
        )
    if order_status is not None:
        conditions.append(OrderModel.status == order_status)
    if order_id is not None:
        conditions.append(OrderModel.id == order_id)

    total = (
        await db.execute(select(func.count(OrderModel.id)).where(*conditions))
    ).scalar_one()
    items = (
        await db.execute(
            select(OrderModel)
            .where(*conditions)
            .options(selectinload(OrderModel.items))
            .order_by(OrderModel.created_at.desc(), OrderModel.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()
    return OrderListResponse(total=total, page=page, page_size=page_size, items=items)


@router.get("/me", response_model=OrderListResponse)
async def list_my_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(OrderModel)
        .where(OrderModel.user_id == current_user.id)
        .options(selectinload(OrderModel.items))
        .order_by(OrderModel.created_at.desc())
    )
    total = (
        await db.execute(select(func.count()).select_from(query.subquery()))
    ).scalar_one()
    items = (
        await db.execute(query.offset((page - 1) * page_size).limit(page_size))
    ).scalars().all()
    return OrderListResponse(total=total, page=page, page_size=page_size, items=items)


async def _restock(order: OrderModel, db: AsyncSession) -> None:
    """Bekor qilingan buyurtmadagi mahsulotlarni zaxiraga qaytaradi."""
    qty: dict[int, int] = {}
    for item in order.items:
        qty[item.product_id] = qty.get(item.product_id, 0) + item.quantity
    products = (
        await db.execute(
            select(ProductsModel)
            .where(ProductsModel.id.in_(qty))
            .order_by(ProductsModel.id)
            .with_for_update()
        )
    ).scalars()
    for product in products:
        product.stock += qty[product.id]


async def _get_order_for_actor(
    order_id: int,
    current_user: UserModel,
    db: AsyncSession,
    *,
    manage: bool = False,
    lock: bool = False,
) -> OrderModel:
    """Buyurtmani ko'rish/boshqarish huquqini tekshiradi."""
    query = (
        select(OrderModel)
        .where(OrderModel.id == order_id)
        .options(selectinload(OrderModel.items))
    )
    if lock:
        query = query.with_for_update(of=OrderModel)
    order = (await db.execute(query)).scalar_one_or_none()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Buyurtma topilmadi")

    if not manage and order.user_id == current_user.id:
        return order
    if current_user.role == UserRole.USER:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu buyurtmaga ruxsatingiz yo'q")
    if current_user.role != UserRole.SUPER_ADMIN:
        product = (
            await db.execute(
                select(ProductsModel).where(ProductsModel.id == order.items[0].product_id)
            )
        ).scalar_one_or_none()
        if (
            not product
            or not current_user.market_id
            or product.market_id != current_user.market_id
        ):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Bu buyurtmaga ruxsatingiz yo'q")
    return order


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _get_order_for_actor(order_id, current_user, db)


@router.post("/{order_id}/cancel", response_model=OrderResponse)
async def cancel_my_order(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mijoz o'z buyurtmasini bekor qiladi."""
    order = (
        await db.execute(
            select(OrderModel)
            .where(OrderModel.id == order_id, OrderModel.user_id == current_user.id)
            .options(selectinload(OrderModel.items))
            .with_for_update(of=OrderModel)
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Buyurtma topilmadi")

    if order.status == OrderStatus.CANCELED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Buyurtma allaqachon bekor qilingan")
    if order.status != OrderStatus.NEW:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Buyurtma do'kon tomonidan qabul qilingan, endi bekor qilib bo'lmaydi. "
            "Iltimos, do'kon bilan bog'laning",
        )

    pay = order.payment
    if pay and pay.method != PaymentMethod.CASH and pay.status in (PaymentStatus.PAID, PaymentStatus.REVIEW):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Bu buyurtma uchun to'lov qilingan (yoki tekshirilmoqda). Bekor qilish va pulni qaytarish uchun do'kon bilan bog'laning",
        )

    await _restock(order, db)
    order.status = OrderStatus.CANCELED
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order


@router.put("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: int,
    body: OrderStatusUpdate,
    current_user: UserModel = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
):
    order = await _get_order_for_actor(order_id, current_user, db, manage=True, lock=True)

    if body.status not in _ALLOWED_TRANSITIONS[order.status]:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"'{order.status.value}' holatidan '{body.status.value}' holatiga o'tib bo'lmaydi",
        )

    pay = order.payment
    if (
        body.status != OrderStatus.CANCELED
        and pay
        and pay.method in (PaymentMethod.PAYME, PaymentMethod.CARD)
        and pay.status != PaymentStatus.PAID
    ):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Bu buyurtma hali to'lanmagan — to'lov tasdiqlangunga qadar davom ettirib bo'lmaydi",
        )

    if body.status == OrderStatus.CANCELED:
        await _restock(order, db)

    if body.status == OrderStatus.DONE:
        if pay and pay.method == PaymentMethod.CASH and pay.status == PaymentStatus.PENDING:
            pay.status = PaymentStatus.PAID
            pay.paid_at = datetime.now(timezone.utc)
        for item in order.items:
            db.add(
                StatisticModel(
                    order_id=order.id,
                    order_item_id=item.id,
                    market_id=(
                        await db.execute(
                            select(ProductsModel.market_id).where(
                                ProductsModel.id == item.product_id
                            )
                        )
                    ).scalar_one(),
                    product_id=item.product_id,
                    staff_id=current_user.id,
                    quantity=item.quantity,
                    price=item.price,
                    total_price=item.price * item.quantity,
                    delivery_type=order.delivery_type,
                )
            )

    order.status = body.status
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order
