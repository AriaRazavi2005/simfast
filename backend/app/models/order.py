from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utcnow
from app.models.enums import OrderStatus

if TYPE_CHECKING:
    from app.models.catalog import ServiceCatalog
    from app.models.transaction import Transaction
    from app.models.user import User


class Order(Base):
    """Virtual number order with 15-minute OTP lifecycle state machine."""

    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("price_toman > 0", name="ck_orders_price_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    catalog_id: Mapped[int] = mapped_column(
        ForeignKey("service_catalog.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    external_provider_id: Mapped[str] = mapped_column(
        String(128), unique=True, nullable=False
    )
    virtual_number: Mapped[str] = mapped_column(String(32), nullable=False)
    otp_code: Mapped[str | None] = mapped_column(String(32), nullable=True)
    price_toman: Mapped[int] = mapped_column(BigInteger, nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        SAEnum(
            OrderStatus,
            native_enum=False,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
            validate_strings=True,
        ),
        default=OrderStatus.WAITING_FOR_SMS,
        index=True,
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    user: Mapped[User] = relationship(back_populates="orders")
    catalog_item: Mapped[ServiceCatalog] = relationship(back_populates="orders")
    transactions: Mapped[list[Transaction]] = relationship(back_populates="order")
