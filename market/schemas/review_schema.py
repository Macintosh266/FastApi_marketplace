from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ReviewCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    rating: int = Field(ge=1, le=5)
    title: str | None = Field(default=None, max_length=120)
    text: str | None = Field(default=None, max_length=2000)


class CommentCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    text: str = Field(min_length=2, max_length=1500)


class AuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    rating: int
    title: str | None = None
    text: str | None = None
    created_at: datetime
    user: AuthorOut
    can_delete: bool = False


class ReviewSummary(BaseModel):
    average: float
    count: int
    distribution: dict[int, int]


class ReviewListResponse(BaseModel):
    summary: ReviewSummary
    mine: ReviewOut | None = None
    items: list[ReviewOut]


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    text: str
    created_at: datetime
    user: AuthorOut
    can_delete: bool = False


class CommentListResponse(BaseModel):
    total: int
    items: list[CommentOut]
