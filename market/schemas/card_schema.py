from pydantic import BaseModel, ConfigDict, Field


class CardCreate(BaseModel):
    """Karta raqami faqat tekshirish uchun qabul qilinadi — saqlanmaydi (faqat oxirgi 4 raqam)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    number: str = Field(max_length=32)
    holder: str | None = Field(None, max_length=60)
    expiry: str | None = Field(None, max_length=5)


class CardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand: str
    last4: str
    holder: str | None = None
    expiry: str | None = None
    is_default: bool


class TransferCardUpdate(BaseModel):
    """Do'kon kartasi (super admin kiritadi)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    number: str = Field(max_length=32)
    holder: str | None = Field(None, max_length=60)
    note: str | None = Field(None, max_length=200)


class TransferCardResponse(BaseModel):
    enabled: bool
    number: str | None = None
    brand: str | None = None
    holder: str | None = None
    note: str | None = None
