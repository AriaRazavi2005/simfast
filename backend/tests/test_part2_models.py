from collections.abc import AsyncGenerator
from datetime import timedelta

import pytest
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import utcnow
from app.db.database import create_engine_for_url, create_session_factory, init_db
from app.models import (
    Order,
    OrderStatus,
    ServiceCatalog,
    Transaction,
    TransactionType,
    User,
    UserRole,
    Wallet,
)


@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide an isolated in-memory SQLite session with all ERD tables initialized."""
    test_engine = create_engine_for_url("sqlite+aiosqlite:///:memory:")
    await init_db(test_engine)
    session_factory = create_session_factory(test_engine)

    async with session_factory() as session:
        yield session

    await test_engine.dispose()


async def test_all_five_erd_tables_created(db_session: AsyncSession) -> None:
    conn = await db_session.connection()
    table_names = await conn.run_sync(
        lambda sync_conn: set(inspect(sync_conn).get_table_names())
    )
    assert table_names == {
        "users",
        "wallets",
        "service_catalog",
        "orders",
        "transactions",
    }


async def test_user_wallet_one_to_one_and_defaults(db_session: AsyncSession) -> None:
    user = User(phone_number="09123456789", password_hash="hashed-secret")
    db_session.add(user)
    await db_session.flush()

    wallet = Wallet(user_id=user.id)
    db_session.add(wallet)
    await db_session.commit()

    await db_session.refresh(user)
    await db_session.refresh(wallet)
    assert user.role == UserRole.USER
    assert wallet.available_balance == 0
    assert wallet.locked_balance == 0

    duplicate_wallet = Wallet(user_id=user.id, available_balance=1000)
    db_session.add(duplicate_wallet)
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_duplicate_phone_number_rejected(db_session: AsyncSession) -> None:
    db_session.add(User(phone_number="09120001122", password_hash="hash-1"))
    await db_session.commit()

    db_session.add(User(phone_number="09120001122", password_hash="hash-2"))
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_wallet_negative_available_balance_rejected(
    db_session: AsyncSession,
) -> None:
    user = User(phone_number="09120002233", password_hash="hash")
    db_session.add(user)
    await db_session.flush()

    db_session.add(Wallet(user_id=user.id, available_balance=-1, locked_balance=0))
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_wallet_negative_locked_balance_rejected(
    db_session: AsyncSession,
) -> None:
    user = User(phone_number="09120003344", password_hash="hash")
    db_session.add(user)
    await db_session.flush()

    db_session.add(Wallet(user_id=user.id, available_balance=1000, locked_balance=-50))
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_foreign_key_enforcement_on_sqlite(db_session: AsyncSession) -> None:
    db_session.add(Wallet(user_id=99999, available_balance=0, locked_balance=0))
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_catalog_constraints_and_uniqueness(db_session: AsyncSession) -> None:
    item = ServiceCatalog(
        service_code="telegram",
        service_name="تلگرام (Telegram)",
        country_code="US",
        country_name="ایالات متحده",
        operator_name="virtual21",
        price_toman=55000,
        stock_count=100,
        success_rate=94.5,
        is_active=True,
    )
    db_session.add(item)
    await db_session.commit()

    duplicate_item = ServiceCatalog(
        service_code="telegram",
        service_name="تلگرام (Telegram)",
        country_code="US",
        country_name="ایالات متحده",
        operator_name="virtual21",
        price_toman=60000,
        stock_count=10,
        success_rate=90.0,
    )
    db_session.add(duplicate_item)
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()

    for bad_kwargs in (
        {"price_toman": 0, "operator_name": "op-zero-price"},
        {"stock_count": -1, "operator_name": "op-neg-stock"},
        {"success_rate": 105.0, "operator_name": "op-bad-rate"},
    ):
        params = {
            "service_code": "openai",
            "service_name": "OpenAI",
            "country_code": "GB",
            "country_name": "انگلیس",
            "operator_name": "virtual1",
            "price_toman": 70000,
            "stock_count": 5,
            "success_rate": 95.0,
            **bad_kwargs,
        }
        db_session.add(ServiceCatalog(**params))
        with pytest.raises(IntegrityError):
            await db_session.commit()
        await db_session.rollback()


async def test_full_order_and_transaction_lifecycle_relationships(
    db_session: AsyncSession,
) -> None:
    user = User(phone_number="09121112233", password_hash="hash")
    wallet = Wallet(user=user, available_balance=200000, locked_balance=0)
    catalog = ServiceCatalog(
        service_code="telegram",
        service_name="تلگرام (Telegram)",
        country_code="US",
        country_name="ایالات متحده",
        operator_name="virtual21",
        price_toman=55000,
        stock_count=42,
        success_rate=96.0,
    )
    db_session.add_all([user, wallet, catalog])
    await db_session.flush()

    deposit_tx = Transaction(
        wallet_id=wallet.id,
        order_id=None,
        amount=200000,
        tx_type=TransactionType.DEPOSIT,
        description="شارژ کیف پول از درگاه ریالی",
    )
    order = Order(
        user_id=user.id,
        catalog_id=catalog.id,
        external_provider_id="5sim-998877",
        virtual_number="+12025550148",
        otp_code=None,
        price_toman=55000,
        status=OrderStatus.WAITING_FOR_SMS,
        expires_at=utcnow() + timedelta(minutes=15),
    )
    db_session.add_all([deposit_tx, order])
    await db_session.flush()

    hold_tx = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=55000,
        tx_type=TransactionType.HOLD,
        description=f"بلوکه وجه بابت سفارش #{order.id}",
    )
    db_session.add(hold_tx)
    await db_session.commit()

    order.otp_code = "48291"
    order.status = OrderStatus.RECEIVED
    commit_tx = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=55000,
        tx_type=TransactionType.COMMIT,
        description=f"کسر قطعی وجه بابت سفارش #{order.id}",
    )
    db_session.add(commit_tx)
    await db_session.commit()

    saved_order = (
        await db_session.execute(select(Order).where(Order.id == order.id))
    ).scalar_one()
    assert saved_order.status == OrderStatus.RECEIVED
    assert saved_order.otp_code == "48291"
    assert saved_order.user_id == user.id
    assert saved_order.catalog_id == catalog.id


async def test_single_refund_guarantee_db_constraint(
    db_session: AsyncSession,
) -> None:
    user = User(phone_number="09124445566", password_hash="hash")
    wallet = Wallet(user=user, available_balance=100000, locked_balance=50000)
    catalog = ServiceCatalog(
        service_code="whatsapp",
        service_name="واتساپ (WhatsApp)",
        country_code="DE",
        country_name="آلمان",
        operator_name="virtual3",
        price_toman=50000,
        stock_count=15,
        success_rate=91.0,
    )
    db_session.add_all([user, wallet, catalog])
    await db_session.flush()

    order = Order(
        user_id=user.id,
        catalog_id=catalog.id,
        external_provider_id="5sim-refund-1",
        virtual_number="+4915112345678",
        price_toman=50000,
        status=OrderStatus.CANCELED,
        expires_at=utcnow() + timedelta(minutes=15),
    )
    db_session.add(order)
    await db_session.flush()

    first_refund = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=50000,
        tx_type=TransactionType.REFUND,
        description="عودت وجه لغو سفارش",
    )
    db_session.add(first_refund)
    await db_session.commit()

    duplicate_refund = Transaction(
        wallet_id=wallet.id,
        order_id=order.id,
        amount=50000,
        tx_type=TransactionType.REFUND,
        description="تلاش مجدد برای عودت وجه",
    )
    db_session.add(duplicate_refund)
    with pytest.raises(IntegrityError):
        await db_session.commit()
    await db_session.rollback()


async def test_transaction_non_positive_amount_rejected(
    db_session: AsyncSession,
) -> None:
    user = User(phone_number="09127778899", password_hash="hash")
    wallet = Wallet(user=user, available_balance=10000, locked_balance=0)
    db_session.add_all([user, wallet])
    await db_session.flush()

    for bad_amount in (0, -500):
        db_session.add(
            Transaction(
                wallet_id=wallet.id,
                order_id=None,
                amount=bad_amount,
                tx_type=TransactionType.DEPOSIT,
                description="مبلغ نامعتبر",
            )
        )
        with pytest.raises(IntegrityError):
            await db_session.commit()
        await db_session.rollback()
