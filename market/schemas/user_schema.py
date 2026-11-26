from datetime import datetime

from pydantic import model_validator, BaseModel, ConfigDict, EmailStr, Field, field_validator

from market.enums.enum import Language, UserRole

PHONE_PATTERN = r"^\+?998[0-9]{9}$"


def _check_password_bytes(v: str) -> str:
    if len(v.encode("utf-8")) > 72:
        raise ValueError("Parol 72 baytdan oshmasligi kerak")
    return v


class UserCreate(BaseModel):
    """Ro'yxatdan o'tish. Role bu yerda YO'Q: hamma yangi foydalanuvchi oddiy USER bo'ladi."""

    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    phone_number: str = Field(pattern=PHONE_PATTERN)
    password: str = Field(min_length=6, max_length=72)
    language: Language = Language.UZ

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, v: str) -> str:
        return _check_password_bytes(v)


class UserUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str | None = Field(None, min_length=2, max_length=255)
    phone_number: str | None = Field(None, pattern=PHONE_PATTERN)
    language: Language | None = None


class UserRoleUpdate(BaseModel):
    role: UserRole
    market_id: int | None = Field(None, gt=0)


class UserBanUpdate(BaseModel):
    is_banned: bool


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr | None = None
    phone_number: str | None = None
    language: Language
    role: UserRole
    market_id: int | None = None
    is_banned: bool
    created_at: datetime


class UserListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[UserResponse]


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class RefreshRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6, max_length=72)

    @field_validator("new_password")
    @classmethod
    def validate_password_bytes(cls, v: str) -> str:
        return _check_password_bytes(v)


class AddressCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    address: str = Field(min_length=3, max_length=500)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)

    @model_validator(mode="after")
    def point_is_complete(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("latitude va longitude birga berilishi kerak")
        return self


class AddressUpdate(BaseModel):
    """Manzilni o'zgartirish: matn va/yoki xaritadagi nuqta."""

    model_config = ConfigDict(str_strip_whitespace=True)

    address: str | None = Field(None, min_length=3, max_length=500)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)

    @model_validator(mode="after")
    def point_is_complete(self):
        given = self.model_fields_set & {"latitude", "longitude"}
        if given and given != {"latitude", "longitude"}:
            raise ValueError("latitude va longitude birga berilishi kerak")
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("latitude va longitude birga berilishi kerak")
        return self


class AddressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    address: str
    latitude: float | None = None
    longitude: float | None = None
    is_active: bool
    is_default: bool = False


class EmailChangeRequest(BaseModel):
    new_email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, v: str) -> str:
        return _check_password_bytes(v)