"""Rasmlarni diskda saqlash (mahsulot, kategoriya stikeri, brend rasmi, sayt logotipi)."""
import asyncio
import re
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from market.config import settings

UPLOAD_ROOT = Path(settings.UPLOAD_DIR).resolve()
FOLDERS = ("products", "categories", "brands", "site")
for _f in FOLDERS:
    (UPLOAD_ROOT / _f).mkdir(parents=True, exist_ok=True)
PRODUCT_DIR = UPLOAD_ROOT / "products"

MAX_IMAGE_BYTES = settings.MAX_IMAGE_MB * 1024 * 1024
_OWN_NAME = re.compile(r"^[0-9a-f]{32}\.(jpg|png|webp|gif)$")


def detect_image_ext(data: bytes) -> str | None:
    """Fayl nomiga/Content-Type'ga ishonmasdan, haqiqiy tarkibga (magic bytes) qarab aniqlaydi."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


async def read_upload(file: UploadFile) -> tuple[bytes, str]:
    """Yuklangan faylni o'qiydi va tekshiradi. Muammo bo'lsa tushunarli HTTP xato ko'taradi."""
    data = await file.read(MAX_IMAGE_BYTES + 1)
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Fayl bo'sh")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"Rasm hajmi {MAX_IMAGE_BYTES // (1024 * 1024)} MB dan oshmasligi kerak",
        )
    ext = detect_image_ext(data)
    if ext is None:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Faqat JPG, PNG, WEBP yoki GIF rasm yuklang"
        )
    return data, ext


async def save_image(folder: str, data: bytes, ext: str) -> str:
    assert folder in FOLDERS
    name = f"{uuid.uuid4().hex}.{ext}"
    await asyncio.to_thread((UPLOAD_ROOT / folder / name).write_bytes, data)
    return name


def delete_image(folder: str, name: str | None) -> None:
    """Faqat bizning formatdagi nomli faylni o'chiradi (eski/boshqa qiymatlarga tegmaydi)."""
    if name and folder in FOLDERS and _OWN_NAME.match(name):
        (UPLOAD_ROOT / folder / name).unlink(missing_ok=True)


async def save_product_image(data: bytes, ext: str) -> str:
    return await save_image("products", data, ext)


def delete_product_image(name: str | None) -> None:
    delete_image("products", name)
