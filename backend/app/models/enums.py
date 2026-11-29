from enum import Enum


class UserRole(str, Enum):
    """Supported user authorization roles."""

    USER = "user"
    ADMIN = "admin"


class OrderStatus(str, Enum):
    """State machine values for virtual number orders."""

    WAITING_FOR_SMS = "WAITING_FOR_SMS"
    RECEIVED = "RECEIVED"
    CANCELED = "CANCELED"
    TIMEOUT = "TIMEOUT"


class TransactionType(str, Enum):
    """Financial ledger transaction categories."""

    DEPOSIT = "DEPOSIT"
    HOLD = "HOLD"
    COMMIT = "COMMIT"
    REFUND = "REFUND"
