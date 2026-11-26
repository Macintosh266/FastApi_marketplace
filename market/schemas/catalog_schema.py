from pydantic import BaseModel, ConfigDict, Field


class CategoryCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)
    parent_id: int | None = Field(None, gt=0)


class CategoryUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(None, min_length=1, max_length=255)
    parent_id: int | None = Field(None, gt=0)


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    parent_id: int | None = None
    sticker: str | None = None


class BrandCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)


class BrandResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    image: str | None = None


class MarketCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)
    address: str = Field(min_length=1, max_length=500)
    is_active: bool = True
    billz_shop_id: str | None = Field(None, max_length=64)
    billz_secret_key: str | None = Field(None, max_length=512)


class MarketUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(None, min_length=1, max_length=255)
    address: str | None = Field(None, min_length=1, max_length=500)
    is_active: bool | None = None
    billz_shop_id: str | None = Field(None, max_length=64)
    billz_secret_key: str | None = Field(None, max_length=512)


class MarketResponse(BaseModel):
    """billz_secret_key HECH QACHON javobga qo'shilmaydi."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str
    is_active: bool


class MarketNameUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)


class MarketAddressUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    address: str = Field(min_length=1, max_length=500)
