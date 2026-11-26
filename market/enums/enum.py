import enum


def enum_values(enum_cls: type[enum.Enum]) -> list[str]:
    """SQLAlchemy uchun: Enum ustuniga a'zoning NOMI ("USER") emas, QIYMATI ("user") yozilishi/o'qilishi uchun `values_callable=enum_values` sifatida beriladi."""
    return [member.value for member in enum_cls]


class UserRole(str, enum.Enum):
    USER = "user"
    STAFF = "staff"
    ADMIN = "admin"
    SUPER_ADMIN = "super_admin"


class Language(str, enum.Enum):
    UZ = "uz"
    RU = "ru"
    EN = "en"


class OrderStatus(str, enum.Enum):
    NEW = "new"
    CONFIRMED = "confirmed"
    DELIVERING = "delivering"
    DONE = "done"
    CANCELED = "canceled"


class DeliveryType(str, enum.Enum):
    PICKUP = "pickup"
    DELIVERY = "delivery"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    PAYME = "payme"
    CARD = "card"


class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    REVIEW = "review"
    PAID = "paid"
    REFUNDED = "refunded"
