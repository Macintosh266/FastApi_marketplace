"""To'lovlar: usullar ro'yxati, Payme to'lov havolasi va Payme Merchant API (JSON-RPC)."""
import base64
import hmac
import time
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from market.config import settings
from market.database import get_db
from market.enums.enum import OrderStatus, PaymentMethod, PaymentStatus
from market.models import OrderModel, PaymeTransactionModel, TransferCardModel, UserModel
from market.schemas.card_schema import TransferCardResponse, TransferCardUpdate
from market.schemas.order_schema import OrderResponse
from market.views.cards import _clean_number, card_brand
from market.views.deps import get_current_user, require_super_admin
from market.views.orders import _get_order_for_actor, _restock

router = APIRouter(prefix="/payments", tags=["Payments"])

PAYME_TIMEOUT_MS = 12 * 60 * 60 * 1000


@router.get("/methods")
async def payment_methods(db: AsyncSession = Depends(get_db)):
    """Buyurtma berishda ko'rsatiladigan to'lov usullari."""
    has_card = (await db.execute(select(TransferCardModel.id))).first() is not None
    return [
        {"code": PaymentMethod.CASH.value, "enabled": True},
        {"code": PaymentMethod.PAYME.value, "enabled": settings.payme_enabled},
        {"code": PaymentMethod.CARD.value, "enabled": has_card},
    ]


async def _transfer_card(db: AsyncSession) -> TransferCardModel | None:
    return (await db.execute(select(TransferCardModel).order_by(TransferCardModel.id).limit(1))).scalar_one_or_none()


def _transfer_card_out(card: TransferCardModel | None) -> TransferCardResponse:
    if not card:
        return TransferCardResponse(enabled=False)
    return TransferCardResponse(
        enabled=True, number=card.card_number, brand=card_brand(card.card_number),
        holder=card.card_holder, note=card.note,
    )


@router.get("/transfer-card", response_model=TransferCardResponse)
async def get_transfer_card(
    _: UserModel = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Xaridor o'tkazma qilishi uchun do'kon kartasi (faqat tizimga kirganlarga ko'rsatiladi)."""
    return _transfer_card_out(await _transfer_card(db))


@router.put("/transfer-card", response_model=TransferCardResponse)
async def set_transfer_card(
    body: TransferCardUpdate,
    _: UserModel = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    number = _clean_number(body.number)
    holder = " ".join(body.holder.split()).upper() if body.holder else None
    card = await _transfer_card(db)
    if card is None:
        card = TransferCardModel()
        db.add(card)
    card.card_number, card.card_holder, card.note = number, holder, (body.note or None)
    await db.commit()
    await db.refresh(card)
    return _transfer_card_out(card)


@router.delete("/transfer-card", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transfer_card(
    _: UserModel = Depends(require_super_admin), db: AsyncSession = Depends(get_db)
):
    card = await _transfer_card(db)
    if card:
        await db.delete(card)
        await db.commit()


@router.post("/orders/{order_id}/transfer-done", response_model=OrderResponse)
async def mark_transfer_done(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mijoz kartaga pul o'tkazganini bildiradi — to'lov do'kon tekshiruviga o'tadi."""
    order = (
        await db.execute(
            select(OrderModel)
            .where(OrderModel.id == order_id, OrderModel.user_id == current_user.id)
            .with_for_update(of=OrderModel)
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Buyurtma topilmadi")
    pay = order.payment
    if not pay or pay.method != PaymentMethod.CARD:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bu buyurtma kartaga o'tkazma bilan to'lanmaydi")
    if order.status == OrderStatus.CANCELED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Buyurtma bekor qilingan")
    if pay.status == PaymentStatus.PAID:
        raise HTTPException(status.HTTP_409_CONFLICT, "To'lov allaqachon tasdiqlangan")
    pay.status = PaymentStatus.REVIEW
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order


async def _manage_card_payment(order_id: int, user: UserModel, db: AsyncSession) -> OrderModel:
    order = await _get_order_for_actor(order_id, user, db, manage=True, lock=True)
    pay = order.payment
    if not pay or pay.method != PaymentMethod.CARD:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bu buyurtma kartaga o'tkazma bilan to'lanmaydi")
    if order.status == OrderStatus.CANCELED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Buyurtma bekor qilingan")
    return order


@router.post("/orders/{order_id}/confirm", response_model=OrderResponse)
async def confirm_transfer(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Xodim/admin: pul kartaga tushganini tasdiqlaydi."""
    order = await _manage_card_payment(order_id, current_user, db)
    if order.payment.status == PaymentStatus.PAID:
        raise HTTPException(status.HTTP_409_CONFLICT, "To'lov allaqachon tasdiqlangan")
    order.payment.status = PaymentStatus.PAID
    order.payment.paid_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order


@router.post("/orders/{order_id}/reject", response_model=OrderResponse)
async def reject_transfer(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Xodim/admin: pul tushmagan — to'lov yana 'to'lanmagan' holatiga qaytadi."""
    order = await _manage_card_payment(order_id, current_user, db)
    if order.payment.status != PaymentStatus.REVIEW:
        raise HTTPException(status.HTTP_409_CONFLICT, "Faqat tekshiruvdagi to'lovni rad etish mumkin")
    order.payment.status = PaymentStatus.PENDING
    await db.commit()
    await db.refresh(order, attribute_names=["items", "payment"])
    return order


def _tiyin(amount) -> int:
    """so'm -> tiyin (butun son)."""
    return int((Decimal(amount) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def payme_checkout_link(order_id: int, amount) -> str:
    params = (
        f"m={settings.PAYME_MERCHANT_ID};ac.order_id={order_id};"
        f"a={_tiyin(amount)};c={settings.PAYME_RETURN_URL};l=uz"
    )
    return f"{settings.payme_checkout_url}/{base64.b64encode(params.encode()).decode()}"


@router.post("/orders/{order_id}/payme-link")
async def get_payme_link(
    order_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Xaridorni Payme to'lov sahifasiga yuboradigan havola (faqat o'z buyurtmasi uchun)."""
    if not settings.payme_enabled:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payme hozircha ulanmagan")
    order = (
        await db.execute(
            select(OrderModel).where(OrderModel.id == order_id, OrderModel.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Buyurtma topilmadi")
    pay = order.payment
    if not pay or pay.method != PaymentMethod.PAYME:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bu buyurtma Payme orqali to'lanmaydi")
    if pay.status == PaymentStatus.PAID:
        raise HTTPException(status.HTTP_409_CONFLICT, "Buyurtma allaqachon to'langan")
    if order.status == OrderStatus.CANCELED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Buyurtma bekor qilingan")
    return {"url": payme_checkout_link(order.id, order.total_price)}


class PaymeError(Exception):
    def __init__(self, code: int, ru: str, uz: str, en: str, data: str | None = None):
        self.code, self.data = code, data
        self.message = {"ru": ru, "uz": uz, "en": en}


def _unauthorized():
    return PaymeError(-32504, "Недостаточно привилегий для выполнения метода",
                      "Usulni bajarish uchun huquq yetarli emas", "Insufficient privilege to perform this method")


def _wrong_amount():
    return PaymeError(-31001, "Неверная сумма", "Noto'g'ri summa", "Wrong amount")


def _order_not_found():
    return PaymeError(-31050, "Заказ не найден", "Buyurtma topilmadi", "Order not found", "order_id")


def _order_not_payable():
    return PaymeError(-31051, "Заказ нельзя оплатить", "Buyurtmani to'lab bo'lmaydi",
                      "Order cannot be paid", "order_id")


def _cant_perform():
    return PaymeError(-31008, "Невозможно выполнить операцию", "Amalni bajarib bo'lmaydi",
                      "Unable to perform operation")


def _tx_not_found():
    return PaymeError(-31003, "Транзакция не найдена", "Tranzaksiya topilmadi", "Transaction not found")


def _cant_cancel():
    return PaymeError(-31007, "Заказ выполнен. Невозможно отменить транзакцию",
                      "Buyurtma bajarilgan. Tranzaksiyani bekor qilib bo'lmaydi",
                      "Order completed. Unable to cancel transaction")


def _now_ms() -> int:
    return int(time.time() * 1000)


def _authorized(request: Request) -> bool:
    if not settings.payme_enabled:
        return False
    header = request.headers.get("Authorization", "")
    expected = "Basic " + base64.b64encode(f"Paycom:{settings.PAYME_KEY}".encode()).decode()
    return hmac.compare_digest(header.encode(), expected.encode())


async def _load_order(db: AsyncSession, params: dict, *, lock: bool = False) -> OrderModel:
    raw = (params.get("account") or {}).get("order_id")
    try:
        order_id = int(raw)
    except (TypeError, ValueError):
        raise _order_not_found()
    query = select(OrderModel).where(OrderModel.id == order_id).options(selectinload(OrderModel.items))
    if lock:
        query = query.with_for_update(of=OrderModel)
    order = (await db.execute(query)).scalar_one_or_none()
    if not order or not order.payment or order.payment.method != PaymentMethod.PAYME:
        raise _order_not_found()
    return order


def _check_payable(order: OrderModel, amount) -> None:
    if not isinstance(amount, int) or amount != _tiyin(order.total_price):
        raise _wrong_amount()
    if order.status == OrderStatus.CANCELED or order.payment.status != PaymentStatus.PENDING:
        raise _order_not_payable()


def _tx_view(tx: PaymeTransactionModel) -> dict:
    return {
        "create_time": tx.create_time,
        "perform_time": tx.perform_time or 0,
        "cancel_time": tx.cancel_time or 0,
        "transaction": str(tx.id),
        "state": tx.state,
        "reason": tx.reason,
    }


async def _get_tx(db: AsyncSession, params: dict, *, lock: bool = False) -> PaymeTransactionModel:
    query = select(PaymeTransactionModel).where(PaymeTransactionModel.payme_id == str(params.get("id", "")))
    if lock:
        query = query.with_for_update()
    tx = (await db.execute(query)).scalar_one_or_none()
    if not tx:
        raise _tx_not_found()
    return tx


async def _expire(db: AsyncSession, tx: PaymeTransactionModel) -> None:
    tx.state, tx.reason, tx.cancel_time = -1, 4, _now_ms()
    await db.commit()


async def check_perform_transaction(db: AsyncSession, params: dict) -> dict:
    order = await _load_order(db, params)
    _check_payable(order, params.get("amount"))
    return {"allow": True}


async def create_transaction(db: AsyncSession, params: dict) -> dict:
    payme_id = str(params.get("id", ""))
    existing = (
        await db.execute(
            select(PaymeTransactionModel).where(PaymeTransactionModel.payme_id == payme_id).with_for_update()
        )
    ).scalar_one_or_none()
    if existing:
        if existing.state != 1:
            raise _cant_perform()
        if _now_ms() - existing.create_time > PAYME_TIMEOUT_MS:
            await _expire(db, existing)
            raise _cant_perform()
        return {"create_time": existing.create_time, "transaction": str(existing.id), "state": existing.state}

    order = await _load_order(db, params, lock=True)
    _check_payable(order, params.get("amount"))

    active = (
        await db.execute(
            select(PaymeTransactionModel).where(
                PaymeTransactionModel.order_id == order.id, PaymeTransactionModel.state == 1
            )
        )
    ).scalars().all()
    for other in active:
        if _now_ms() - other.create_time > PAYME_TIMEOUT_MS:
            other.state, other.reason, other.cancel_time = -1, 4, _now_ms()
        else:
            await db.commit()
            raise _cant_perform()

    tx = PaymeTransactionModel(
        payme_id=payme_id, order_id=order.id, amount=params["amount"], state=1,
        payme_time=int(params.get("time") or 0), create_time=_now_ms(),
    )
    db.add(tx)
    await db.commit()
    await db.refresh(tx)
    return {"create_time": tx.create_time, "transaction": str(tx.id), "state": tx.state}


async def perform_transaction(db: AsyncSession, params: dict) -> dict:
    tx = await _get_tx(db, params, lock=True)
    if tx.state == 2:
        return {"transaction": str(tx.id), "perform_time": tx.perform_time, "state": 2}
    if tx.state != 1:
        raise _cant_perform()
    if _now_ms() - tx.create_time > PAYME_TIMEOUT_MS:
        await _expire(db, tx)
        raise _cant_perform()

    order = (
        await db.execute(select(OrderModel).where(OrderModel.id == tx.order_id).with_for_update(of=OrderModel))
    ).scalar_one()
    if order.status == OrderStatus.CANCELED:
        raise _cant_perform()

    tx.state, tx.perform_time = 2, _now_ms()
    order.payment.status = PaymentStatus.PAID
    order.payment.paid_at = datetime.now(timezone.utc)
    await db.commit()
    return {"transaction": str(tx.id), "perform_time": tx.perform_time, "state": 2}


async def cancel_transaction(db: AsyncSession, params: dict) -> dict:
    tx = await _get_tx(db, params, lock=True)
    reason = params.get("reason")

    if tx.state in (-1, -2):
        return {"transaction": str(tx.id), "cancel_time": tx.cancel_time, "state": tx.state}

    if tx.state == 1:
        tx.state, tx.reason, tx.cancel_time = -1, reason, _now_ms()
        await db.commit()
        return {"transaction": str(tx.id), "cancel_time": tx.cancel_time, "state": -1}

    order = (
        await db.execute(
            select(OrderModel).where(OrderModel.id == tx.order_id)
            .options(selectinload(OrderModel.items)).with_for_update(of=OrderModel)
        )
    ).scalar_one()
    if order.status in (OrderStatus.DELIVERING, OrderStatus.DONE):
        raise _cant_cancel()
    if order.status != OrderStatus.CANCELED:
        await _restock(order, db)
        order.status = OrderStatus.CANCELED
    order.payment.status = PaymentStatus.REFUNDED
    tx.state, tx.reason, tx.cancel_time = -2, reason, _now_ms()
    await db.commit()
    return {"transaction": str(tx.id), "cancel_time": tx.cancel_time, "state": -2}


async def check_transaction(db: AsyncSession, params: dict) -> dict:
    return _tx_view(await _get_tx(db, params))


async def get_statement(db: AsyncSession, params: dict) -> dict:
    start, end = int(params.get("from", 0)), int(params.get("to", 0))
    rows = (
        await db.execute(
            select(PaymeTransactionModel)
            .where(PaymeTransactionModel.payme_time >= start, PaymeTransactionModel.payme_time <= end)
            .order_by(PaymeTransactionModel.payme_time)
        )
    ).scalars().all()
    return {
        "transactions": [
            {
                "id": t.payme_id, "time": t.payme_time, "amount": t.amount,
                "account": {"order_id": str(t.order_id)},
                "create_time": t.create_time, "perform_time": t.perform_time or 0,
                "cancel_time": t.cancel_time or 0, "transaction": str(t.id),
                "state": t.state, "reason": t.reason,
            }
            for t in rows
        ]
    }


_METHODS = {
    "CheckPerformTransaction": check_perform_transaction,
    "CreateTransaction": create_transaction,
    "PerformTransaction": perform_transaction,
    "CancelTransaction": cancel_transaction,
    "CheckTransaction": check_transaction,
    "GetStatement": get_statement,
}


def _rpc_error(rpc_id, code: int, message: dict, data=None) -> JSONResponse:
    err = {"code": code, "message": message}
    if data is not None:
        err["data"] = data
    return JSONResponse({"jsonrpc": "2.0", "id": rpc_id, "error": err})


@router.post("/payme", include_in_schema=False)
async def payme_endpoint(request: Request, db: AsyncSession = Depends(get_db)):
    """Payme serveri chaqiradigan yagona JSON-RPC manzil (Basic auth: Paycom:KEY)."""
    try:
        body = await request.json()
        rpc_id = body.get("id")
        method, params = body["method"], body.get("params") or {}
    except Exception:
        return _rpc_error(None, -32700, {"ru": "Ошибка парсинга JSON", "uz": "JSON xato", "en": "Parse error"})

    if not _authorized(request):
        e = _unauthorized()
        return _rpc_error(rpc_id, e.code, e.message)
    handler = _METHODS.get(method)
    if not handler or not isinstance(params, dict):
        return _rpc_error(rpc_id, -32601, {"ru": "Метод не найден", "uz": "Usul topilmadi", "en": "Method not found"}, method)

    try:
        result = await handler(db, params)
    except PaymeError as e:
        await db.rollback()
        return _rpc_error(rpc_id, e.code, e.message, e.data)
    return JSONResponse({"jsonrpc": "2.0", "id": rpc_id, "result": result})
