from pydantic import BaseModel, ConfigDict, Field, field_validator


class SiteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    brand_name: str
    logo: str | None = None


class SiteUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    brand_name: str = Field(min_length=1, max_length=60)

    @field_validator("brand_name")
    @classmethod
    def no_control_chars(cls, v: str) -> str:
        if any(ord(c) < 32 or ord(c) == 127 for c in v):
            raise ValueError("Nomda boshqaruv belgilari bo'lishi mumkin emas")
        return v
