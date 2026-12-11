from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
import hashlib
import hmac

from app.db.base import utcnow


class PaymentGatewayType(str, Enum):
    """Supported wallet top-up payment gateways."""

    RIAL = "rial"
    CRYPTO = "crypto"


class PaymentIntentStatus(str, Enum):
    """Lifecycle status of an initiated top-up payment intent."""

    PENDING = "PENDING"
    PAID = "PAID"
    FAILED = "FAILED"


@dataclass
class PaymentIntent:
    """In-memory payment intent awaiting gateway callback confirmation."""

    payment_id: str
    user_id: int
    amount: int
    gateway: PaymentGatewayType
    payment_url: str
    status: PaymentIntentStatus = PaymentIntentStatus.PENDING
    created_at: datetime = field(default_factory=utcnow)


class PaymentGatewayAdapter(ABC):
    """Abstract payment gateway adapter with HMAC callback verification."""

    def __init__(self, webhook_secret: str) -> None:
        self.webhook_secret = webhook_secret

    @property
    @abstractmethod
    def gateway_type(self) -> PaymentGatewayType:
        """Return the gateway identifier handled by this adapter."""

    @property
    @abstractmethod
    def deposit_description(self) -> str:
        """Return Persian ledger description for successful deposits."""

    @abstractmethod
    def create_payment_url(self, payment_id: str, amount: int) -> str:
        """Build checkout redirect URL for the user."""

    def sign_callback(self, payment_id: str, status: str) -> str:
        """Compute deterministic HMAC-SHA256 webhook signature."""
        message = f"{payment_id}:{status}".encode("utf-8")
        return hmac.new(
            self.webhook_secret.encode("utf-8"),
            message,
            hashlib.sha256,
        ).hexdigest()

    def verify_signature(self, payment_id: str, status: str, signature: str) -> bool:
        """Validate callback HMAC-SHA256 signature in constant time."""
        expected = self.sign_callback(payment_id, status)
        return hmac.compare_digest(expected, signature)


class RialPaymentAdapter(PaymentGatewayAdapter):
    """Iranian Shetab Rial payment gateway adapter."""

    @property
    def gateway_type(self) -> PaymentGatewayType:
        return PaymentGatewayType.RIAL

    @property
    def deposit_description(self) -> str:
        return "شارژ کیف پول (درگاه ریالی شتاب)"

    def create_payment_url(self, payment_id: str, amount: int) -> str:
        return f"https://gateway.zibal.ir/start/{payment_id}"


class CryptoPaymentAdapter(PaymentGatewayAdapter):
    """Cryptocurrency (USDT) payment gateway adapter."""

    @property
    def gateway_type(self) -> PaymentGatewayType:
        return PaymentGatewayType.CRYPTO

    @property
    def deposit_description(self) -> str:
        return "شارژ کیف پول (درگاه ارز دیجیتال کریپتو)"

    def create_payment_url(self, payment_id: str, amount: int) -> str:
        return f"https://pay.simfast.ir/crypto/{payment_id}"


def get_payment_adapter(
    gateway: PaymentGatewayType,
    webhook_secret: str,
) -> PaymentGatewayAdapter:
    """Instantiate the matching payment adapter for the requested gateway."""
    adapters: dict[PaymentGatewayType, type[PaymentGatewayAdapter]] = {
        PaymentGatewayType.RIAL: RialPaymentAdapter,
        PaymentGatewayType.CRYPTO: CryptoPaymentAdapter,
    }
    return adapters[gateway](webhook_secret=webhook_secret)
