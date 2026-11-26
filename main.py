import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from market.bootstrap import ensure_super_admin
from market.config import settings
from market.database.engine import create_tables, get_engine_status
from market.storage import UPLOAD_ROOT
from market.views import auth, cards, catalog, feedback, orders, payments, products, reviews, users, statistic, site_settings


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.FileHandler("app.log"), logging.StreamHandler()],
)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("API ishga tushmoqda...")
    try:
        await create_tables()
        logger.info("Jadvallar tayyor")

        db_status = await get_engine_status()
        if db_status["status"] == "connected":
            logger.info("Database ulanishi muvaffaqiyatli")
        else:
            logger.warning("Database ulanishida muammo: %s", db_status)

        await ensure_super_admin()
        logger.info("API muvaffaqiyatli ishga tushdi. Hujjatlar: /docs")
    except Exception:
        logger.exception("Ishga tushirishda xatolik")
        raise

    yield

    logger.info("API to'xtatilmoqda...")


app = FastAPI(
    title="Mening Do'konim API",
    description="""
    ## Online Do'kon API

    Bu API quyidagi imkoniyatlarni taqdim etadi:
    * 🔐 Foydalanuvchi autentifikatsiyasi (JWT token)
    * 📦 Mahsulotlarni boshqarish
    * 🛍️ Buyurtmalar
    * 💬 Fikr-mulohazalar
    * 👥 Foydalanuvchilarni boshqarish (Admin)

    ## Rollar:
    * **user** - Mahsulotlarni ko'rish, buyurtma berish
    * **staff** - Bitta do'konda mahsulot/buyurtmalarni boshqarish
    * **admin** - Bitta do'konning to'liq boshqaruvi
    * **super_admin** - Platforma darajasidagi to'liq boshqaruv
    """,
    version="1.0.0",
    contact={"name": "API Support", "email": "support@example.com"},
    license_info={"name": "MIT"},
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["*"],
    max_age=600,
)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": exc.status_code,
                "message": exc.detail,
                "path": request.url.path,
            },
        },
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = [
        {
            "field": " -> ".join(str(loc) for loc in error["loc"]),
            "message": error["msg"],
            "type": error["type"],
        }
        for error in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": {
                "code": 422,
                "message": "Ma'lumotlar validatsiyadan o'tmadi",
                "details": errors,
                "path": request.url.path,
            },
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error("Kutilmagan xatolik: %s", exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {
                "code": 500,
                "message": "Serverda xatolik yuz berdi",
                "path": request.url.path,
            },
        },
    )


app.include_router(auth.router, prefix="")
app.include_router(cards.router, prefix="")
app.include_router(users.router, prefix="")
app.include_router(products.router, prefix="")
app.include_router(reviews.router, prefix="")
app.include_router(catalog.router, prefix="")
app.include_router(orders.router, prefix="")
app.include_router(payments.router, prefix="")
app.include_router(feedback.router, prefix="")
app.include_router(statistic.router, prefix="")
app.include_router(site_settings.router, prefix="")


class UploadsFiles(StaticFiles):
    """Fayl nomlari tasodifiy (o'zgarmas), shuning uchun uzoq keshlash xavfsiz."""

    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response


app.mount("/uploads", UploadsFiles(directory=UPLOAD_ROOT), name="uploads")


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = datetime.now(timezone.utc)
    response = await call_next(request)
    process_time = (datetime.now(timezone.utc) - start_time).total_seconds()
    response.headers["X-Process-Time"] = str(process_time)
    logger.info(
        "%s %s -> %s (%.3fs)",
        request.method,
        request.url.path,
        response.status_code,
        process_time,
    )
    return response


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "Mening Do'konim API",
        "version": "1.0.0",
        "status": "running",
        "documentation": {"swagger": "/docs", "redoc": "/redoc"},
    }


@app.get("/health", tags=["Health"])
async def health_check():
    db_status = await get_engine_status()
    return {
        "status": "healthy" if db_status["status"] == "connected" else "degraded",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database": db_status,
    }


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
        workers=1,
    )
