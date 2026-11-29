from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Float,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.order import Order


class ServiceCatalog(Base):
    """Available service/country/operator tariffs exposed in the catalog."""

    __tablename__ = "service_catalog"
    __table_args__ = (
        UniqueConstraint(
            "service_code",
            "country_code",
            "operator_name",
            name="uq_catalog_service_country_operator",
        ),
        CheckConstraint("price_toman > 0", name="ck_catalog_price_positive"),
        CheckConstraint("stock_count >= 0", name="ck_catalog_stock_non_negative"),
        CheckConstraint(
            "success_rate >= 0 AND success_rate <= 100",
            name="ck_catalog_success_rate_range",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    service_code: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    service_name: Mapped[str] = mapped_column(String(100), nullable=False)
    country_code: Mapped[str] = mapped_column(String(10), index=True, nullable=False)
    country_name: Mapped[str] = mapped_column(String(100), nullable=False)
    operator_name: Mapped[str] = mapped_column(String(64), nullable=False)
    price_toman: Mapped[int] = mapped_column(BigInteger, nullable=False)
    stock_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    success_rate: Mapped[float] = mapped_column(Float, default=95.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    orders: Mapped[list[Order]] = relationship(back_populates="catalog_item")
