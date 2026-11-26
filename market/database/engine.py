from collections.abc import AsyncIterator

import logging

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from market.config import settings


class Base(DeclarativeBase):
    pass


engine = create_async_engine(settings.database_url, echo=False, pool_pre_ping=True)

async_session_maker = async_sessionmaker(
    bind=engine, class_=AsyncSession, expire_on_commit=False
)


async def get_db() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: har bir so'rov uchun alohida session."""
    async with async_session_maker() as session:
        yield session


_LATER_COLUMNS = [
    ("products", "discount", "NUMERIC(5, 2) NOT NULL DEFAULT 0"),
    ("categories", "sticker", "VARCHAR(255)"),
    ("brands", "image", "VARCHAR(255)"),
    ("addresses", "is_default", "BOOLEAN NOT NULL DEFAULT FALSE"),
]


def _add_missing_columns(sync_conn) -> None:
    """`create_all` mavjud jadvalga yangi ustun qo'shmaydi."""
    insp = inspect(sync_conn)
    tables = set(insp.get_table_names())
    for table, column, ddl in _LATER_COLUMNS:
        if table in tables and column not in {c["name"] for c in insp.get_columns(table)}:
            sync_conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
            logging.getLogger(__name__).info("%s.%s ustuni qo'shildi", table, column)


async def create_tables() -> None:
    import market.models  # noqa: F401  (jadvallar Base.metadata ga ro'yxatdan o'tishi uchun)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_add_missing_columns)


async def get_engine_status() -> dict:
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "connected"}
    except Exception:
        return {"status": "disconnected"}
