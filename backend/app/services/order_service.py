from datetime import timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.adapters.sms_provider import ProviderError, SMSProviderAdapter
from app.core.config import Settings
from app.core.exceptions import AppError
from app.db.base import utcnow
from app.models.catalog import ServiceCatalog
from app.models.enums import OrderStatus, TransactionType
from app.models.order import Order
from app.models.transaction import Transaction
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.order import OrderResponse, build_order_response, ensure_utc


async def create_order(
    db: AsyncSession,
    user: User,
    catalog_id: int,
    provider: SMSProviderAdapter,
    settings: Settings,
) -> OrderResponse:
    """Atomically hold wallet funds, reserve stock, provision a number, and persist Order."""
    catalog = (
        await db.execute(
            select(ServiceCatalog).where(
                ServiceCatalog.id == catalog_id,
                ServiceCatalog.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()
    if catalog is None:
        raise AppError(
            status_code=404,
            error_code="CATALOG_ITEM_NOT_FOUND",
            message="سرویس یا تعرفه انتخاب‌شده یافت نشد.",
        )

    if catalog.stock_count <= 0:
        raise AppError(
            status_code=400,
            error_code="OUT_OF_STOCK",
            message="موجودی خط برای این سرویس و کشور به پایان رسیده است.",
        )

    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user.id))
    ).scalar_one_or_none()
    if wallet is None:
        raise AppError(
            status_code=404,
            error_code="WALLET_NOT_FOUND",
            message="کیف پول کاربر یافت نشد.",
        )

    price_toman = catalog.price_toman
    now = utcnow()

    # Transaction 1: atomic conditional HOLD + stock decrement before external I/O.
    hold_result = await db.execute(
        update(Wallet)
        .where(Wallet.id == wallet.id, Wallet.available_balance >= price_toman)
        .values(
            available_balance=Wallet.available_balance - price_toman,
            locked_balance=Wallet.locked_balance + price_toman,
            updated_at=now,
        )
    )
    if hold_result.rowcount == 0:
        current_available = (
            await db.execute(
                select(Wallet.available_balance).where(Wallet.id == wallet.id)
            )
        ).scalar_one()
        deficit = max(0, price_toman - current_available)
        await db.rollback()
        raise AppError(
            status_code=400,
            error_code="INSUFFICIENT_BALANCE",
            message=(
                "موجودی آزاد کیف پول برای انجام این سفارش کافی نیست. "
                f"میزان کسری: {deficit:,} تومان"
            ),
        )

    stock_result = await db.execute(
        update(ServiceCatalog)
        .where(
            ServiceCatalog.id == catalog.id,
            ServiceCatalog.is_active.is_(True),
            ServiceCatalog.stock_count >= 1,
        )
        .values(stock_count=ServiceCatalog.stock_count - 1)
    )
    if stock_result.rowcount == 0:
        await db.rollback()
        raise AppError(
            status_code=400,
            error_code="OUT_OF_STOCK",
            message="موجودی خط برای این سرویس و کشور به پایان رسیده است.",
        )

    hold_tx = Transaction(
        wallet_id=wallet.id,
        order_id=None,
        amount=price_toman,
        tx_type=TransactionType.HOLD,
        description=f"بلوکه موقت وجه ({catalog.service_name} - {catalog.country_name})",
    )
    db.add(hold_tx)
    await db.commit()

    # External provider provisioning outside DB write lock.
    try:
        provisioned = await provider.buy_number(
            service_code=catalog.service_code,
            country_code=catalog.country_code,
            operator_name=catalog.operator_name,
        )
    except (ProviderError, Exception) as exc:
        # Transaction 2a: immediate atomic rollback/refund on provider failure.
        await db.execute(
            update(Wallet)
            .where(Wallet.id == wallet.id, Wallet.locked_balance >= price_toman)
            .values(
                locked_balance=Wallet.locked_balance - price_toman,
                available_balance=Wallet.available_balance + price_toman,
                updated_at=utcnow(),
            )
        )
        await db.execute(
            update(ServiceCatalog)
            .where(ServiceCatalog.id == catalog.id)
            .values(stock_count=ServiceCatalog.stock_count + 1)
        )
        refund_tx = Transaction(
            wallet_id=wallet.id,
            order_id=None,
            amount=price_toman,
            tx_type=TransactionType.REFUND,
            description=f"بازگشت فوری وجه به دلیل خطای تامین‌کننده ({catalog.service_name})",
        )
        db.add(refund_tx)
        await db.commit()
        raise AppError(
            status_code=502,
            error_code="PROVIDER_UNAVAILABLE",
            message="تامین‌کننده موقتاً قادر به ارائه شماره نیست؛ مبلغ بلوکه‌شده فوراً به موجودی آزاد شما بازگشت.",
        ) from exc

    # Transaction 2b: persist Order and link HOLD transaction.
    created_at = utcnow()
    expires_at = created_at + timedelta(minutes=settings.ORDER_TTL_MINUTES)
    order = Order(
        user_id=user.id,
        catalog_id=catalog.id,
        external_provider_id=provisioned.external_provider_id,
        virtual_number=provisioned.virtual_number,
        otp_code=None,
        price_toman=price_toman,
        status=OrderStatus.WAITING_FOR_SMS,
        expires_at=expires_at,
        created_at=created_at,
    )
    db.add(order)
    await db.flush()

    hold_tx.order_id = order.id
    hold_tx.description = (
        f"بلوکه وجه بابت سفارش #{order.id} "
        f"({catalog.service_name} - {catalog.country_name})"
    )
    await db.commit()
    await db.refresh(order)

    return build_order_response(order, catalog)


async def _load_owned_order_and_catalog(
    db: AsyncSession,
    order_id: int,
    user: User,
) -> tuple[Order, ServiceCatalog]:
    """Load an order with its catalog item and enforce ownership."""
    order = (
        await db.execute(
            select(Order)
            .options(selectinload(Order.catalog_item))
            .where(Order.id == order_id)
        )
    ).scalar_one_or_none()
    if order is None:
        raise AppError(
            status_code=404,
            error_code="ORDER_NOT_FOUND",
            message="سفارش مورد نظر یافت نشد.",
        )

    if order.user_id != user.id:
        raise AppError(
            status_code=403,
            error_code="FORBIDDEN",
            message="شما مجاز به مشاهده یا تغییر سفارش کاربر دیگر نیستید.",
        )

    return order, order.catalog_item


async def _refund_waiting_order(
    db: AsyncSession,
    order: Order,
    catalog: ServiceCatalog,
    target_status: OrderStatus,
    description: str,
) -> bool:
    """Atomically transition WAITING_FOR_SMS -> CANCELED/TIMEOUT and refund locked funds."""
    transition = await db.execute(
        update(Order)
        .where(
            Order.id == order.id,
            Order.status == OrderStatus.WAITING_FOR_SMS,
        )
        .values(status=target_status)
    )
    if transition.rowcount == 0:
        await db.rollback()
        return False

    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == order.user_id))
    ).scalar_one()

    await db.execute(
        update(Wallet)
        .where(
            Wallet.id == wallet.id,
            Wallet.locked_balance >= order.price_toman,
        )
        .values(
            locked_balance=Wallet.locked_balance - order.price_toman,
            available_balance=Wallet.available_balance + order.price_toman,
            updated_at=utcnow(),
        )
    )
    await db.execute(
        update(ServiceCatalog)
        .where(ServiceCatalog.id == catalog.id)
        .values(stock_count=ServiceCatalog.stock_count + 1)
    )

    refund_tx = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=order.price_toman,
        tx_type=TransactionType.REFUND,
        description=description,
    )
    db.add(refund_tx)
    await db.commit()
    await db.refresh(order)
    return True


async def _commit_order_otp(
    db: AsyncSession,
    order: Order,
    catalog: ServiceCatalog,
    otp_code: str,
) -> bool:
    """Atomically transition WAITING_FOR_SMS -> RECEIVED and commit locked funds."""
    transition = await db.execute(
        update(Order)
        .where(
            Order.id == order.id,
            Order.status == OrderStatus.WAITING_FOR_SMS,
        )
        .values(status=OrderStatus.RECEIVED, otp_code=otp_code)
    )
    if transition.rowcount == 0:
        await db.rollback()
        return False

    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == order.user_id))
    ).scalar_one()

    await db.execute(
        update(Wallet)
        .where(
            Wallet.id == wallet.id,
            Wallet.locked_balance >= order.price_toman,
        )
        .values(
            locked_balance=Wallet.locked_balance - order.price_toman,
            updated_at=utcnow(),
        )
    )

    commit_tx = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=order.price_toman,
        tx_type=TransactionType.COMMIT,
        description=(
            f"کسر قطعی وجه بابت دریافت کد سفارش #{order.id} "
            f"({catalog.service_name} - {catalog.country_name})"
        ),
    )
    db.add(commit_tx)
    await db.commit()
    await db.refresh(order)
    return True


async def reconcile_expired_orders_for_user(
    db: AsyncSession,
    user_id: int,
    provider: SMSProviderAdapter | None = None,
) -> int:
    """Auto-expire any timed-out WAITING_FOR_SMS orders for a user and refund funds."""
    now = utcnow()
    waiting_orders = (
        await db.execute(
            select(Order)
            .options(selectinload(Order.catalog_item))
            .where(
                Order.user_id == user_id,
                Order.status == OrderStatus.WAITING_FOR_SMS,
            )
        )
    ).scalars().all()

    expired_count = 0
    for order in waiting_orders:
        if ensure_utc(order.expires_at) > now:
            continue
        catalog = order.catalog_item
        refunded = await _refund_waiting_order(
            db=db,
            order=order,
            catalog=catalog,
            target_status=OrderStatus.TIMEOUT,
            description=(
                f"بازگشت خودکار وجه پس از اتمام مهلت ۱۵ دقیقه‌ای سفارش #{order.id} "
                f"({catalog.service_name} - {catalog.country_name})"
            ),
        )
        if refunded:
            expired_count += 1
            if provider is not None:
                try:
                    await provider.cancel_number(order.external_provider_id)
                except ProviderError:
                    pass

    return expired_count


async def get_order_status(
    db: AsyncSession,
    order_id: int,
    user: User,
    provider: SMSProviderAdapter,
) -> OrderResponse:
    """Poll order OTP/timeout status, committing or refunding atomically if resolved."""
    order, catalog = await _load_owned_order_and_catalog(db, order_id, user)

    if order.status == OrderStatus.WAITING_FOR_SMS:
        if utcnow() >= ensure_utc(order.expires_at):
            refunded = await _refund_waiting_order(
                db=db,
                order=order,
                catalog=catalog,
                target_status=OrderStatus.TIMEOUT,
                description=(
                    f"بازگشت خودکار وجه پس از اتمام مهلت ۱۵ دقیقه‌ای سفارش #{order.id} "
                    f"({catalog.service_name} - {catalog.country_name})"
                ),
            )
            if refunded:
                try:
                    await provider.cancel_number(order.external_provider_id)
                except ProviderError:
                    pass
            await db.refresh(order)
        else:
            try:
                otp_code = await provider.check_sms(order.external_provider_id)
            except ProviderError:
                otp_code = None

            if otp_code:
                await _commit_order_otp(db, order, catalog, otp_code)
                await db.refresh(order)

    return build_order_response(order, catalog)


async def cancel_order(
    db: AsyncSession,
    order_id: int,
    user: User,
    provider: SMSProviderAdapter,
) -> OrderResponse:
    """Cancel a waiting order and atomically refund locked funds to available balance."""
    order, catalog = await _load_owned_order_and_catalog(db, order_id, user)

    if order.status != OrderStatus.WAITING_FOR_SMS:
        raise AppError(
            status_code=409,
            error_code="INVALID_STATE_TRANSITION",
            message="امکان لغو این سفارش وجود ندارد؛ کد پیامک قبلاً دریافت شده یا سفارش بسته شده است.",
        )

    refunded = await _refund_waiting_order(
        db=db,
        order=order,
        catalog=catalog,
        target_status=OrderStatus.CANCELED,
        description=(
            f"بازگشت وجه بابت لغو سفارش #{order.id} "
            f"({catalog.service_name} - {catalog.country_name})"
        ),
    )
    if not refunded:
        raise AppError(
            status_code=409,
            error_code="INVALID_STATE_TRANSITION",
            message="امکان لغو این سفارش وجود ندارد؛ کد پیامک قبلاً دریافت شده یا سفارش بسته شده است.",
        )

    try:
        await provider.cancel_number(order.external_provider_id)
    except ProviderError:
        pass

    return build_order_response(order, catalog)
