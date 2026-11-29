from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.schemas import CatalogItem, ErrorResponse
from app.services.catalog_service import list_active_catalog

router = APIRouter(prefix="/api", tags=["Catalog"])


@router.get(
    "/catalog",
    response_model=list[CatalogItem],
    summary="دریافت لیست سرویس‌ها، کشورها، موجودی خط و قیمت‌ها",
    responses={
        503: {
            "model": ErrorResponse,
            "description": "خطای موقت سرویس کاتالوگ",
        }
    },
)
async def get_catalog(
    service_code: str | None = Query(
        default=None,
        description="فیلتر اختیاری بر اساس شناسه سرویس مانند telegram",
    ),
    db: AsyncSession = Depends(get_db),
) -> list[CatalogItem]:
    """List active virtual number services, countries, stock counts, and prices."""
    return await list_active_catalog(db, service_code=service_code)
