from abc import ABC, abstractmethod
from dataclasses import dataclass
import secrets
from typing import Any
from uuid import uuid4

import httpx

from app.core.config import Settings


@dataclass
class ProvisionedNumber:
    """Virtual phone number allocated by an upstream SMS provider."""

    external_provider_id: str
    virtual_number: str


class ProviderError(Exception):
    """Raised when an upstream SMS provider fails or rejects an operation."""


class SMSProviderAdapter(ABC):
    """Abstract interface for virtual number provisioning and OTP retrieval."""

    @abstractmethod
    async def buy_number(
        self,
        service_code: str,
        country_code: str,
        operator_name: str,
    ) -> ProvisionedNumber:
        """Purchase and allocate a temporary virtual phone number."""

    @abstractmethod
    async def check_sms(self, external_provider_id: str) -> str | None:
        """Check whether an OTP SMS code has arrived for the given provider order."""

    @abstractmethod
    async def cancel_number(self, external_provider_id: str) -> None:
        """Cancel an active number reservation at the upstream provider."""


class MockSMSProviderAdapter(SMSProviderAdapter):
    """In-memory deterministic SMS provider adapter for local dev and testing."""

    _DIAL_CODES: dict[str, str] = {
        "US": "+1",
        "GB": "+44",
        "DE": "+49",
        "NL": "+31",
        "ID": "+62",
    }

    def __init__(self) -> None:
        self.fail_next_buy: bool = False
        self._orders: dict[str, dict[str, Any]] = {}

    def set_mock_otp(self, external_provider_id: str, otp_code: str) -> None:
        """Inject an OTP code for a mock order (used in tests and demos)."""
        if external_provider_id in self._orders:
            self._orders[external_provider_id]["otp_code"] = otp_code

    async def buy_number(
        self,
        service_code: str,
        country_code: str,
        operator_name: str,
    ) -> ProvisionedNumber:
        if self.fail_next_buy:
            self.fail_next_buy = False
            raise ProviderError("Mock provider simulated failure")

        dial = self._DIAL_CODES.get(country_code.upper(), "+1")
        suffix = "".join(str(secrets.randbelow(10)) for _ in range(10))
        virtual_number = f"{dial}{suffix}"
        external_provider_id = f"mock-{uuid4().hex[:10]}"

        self._orders[external_provider_id] = {
            "service_code": service_code,
            "country_code": country_code,
            "operator_name": operator_name,
            "virtual_number": virtual_number,
            "otp_code": None,
            "canceled": False,
        }
        return ProvisionedNumber(
            external_provider_id=external_provider_id,
            virtual_number=virtual_number,
        )

    async def check_sms(self, external_provider_id: str) -> str | None:
        order = self._orders.get(external_provider_id)
        if order is None or order["canceled"]:
            return None
        return order["otp_code"]

    async def cancel_number(self, external_provider_id: str) -> None:
        if external_provider_id in self._orders:
            self._orders[external_provider_id]["canceled"] = True


class FiveSimProviderAdapter(SMSProviderAdapter):
    """HTTP adapter for the 5sim.net v1 user API."""

    _COUNTRY_SLUGS: dict[str, str] = {
        "US": "usa",
        "GB": "england",
        "DE": "germany",
        "NL": "netherlands",
        "ID": "indonesia",
    }

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://5sim.net/v1",
        timeout_seconds: float = 10.0,
    ) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds

    def _headers(self) -> dict[str, str]:
        if not self.api_key:
            raise ProviderError("FIVESIM_API_KEY is not configured.")
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Accept": "application/json",
        }

    async def buy_number(
        self,
        service_code: str,
        country_code: str,
        operator_name: str,
    ) -> ProvisionedNumber:
        country = self._COUNTRY_SLUGS.get(country_code.upper(), country_code.lower())
        operator = operator_name or "any"
        url = f"{self.base_url}/user/buy/activation/{country}/{operator}/{service_code.lower()}"
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.get(url, headers=self._headers())
        except httpx.HTTPError as exc:
            raise ProviderError(f"5sim request failed: {exc}") from exc

        if response.status_code != 200:
            raise ProviderError(f"5sim buy failed with status {response.status_code}")

        data = response.json()
        provider_id = data.get("id")
        phone = data.get("phone")
        if not provider_id or not phone:
            raise ProviderError("5sim buy response missing id or phone")

        return ProvisionedNumber(
            external_provider_id=str(provider_id),
            virtual_number=str(phone),
        )

    async def check_sms(self, external_provider_id: str) -> str | None:
        url = f"{self.base_url}/user/check/{external_provider_id}"
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.get(url, headers=self._headers())
        except httpx.HTTPError as exc:
            raise ProviderError(f"5sim check failed: {exc}") from exc

        if response.status_code != 200:
            raise ProviderError(f"5sim check failed with status {response.status_code}")

        data = response.json()
        sms_list = data.get("sms") or []
        if sms_list and isinstance(sms_list, list):
            code = sms_list[0].get("code")
            return str(code) if code is not None else None
        return None

    async def cancel_number(self, external_provider_id: str) -> None:
        url = f"{self.base_url}/user/cancel/{external_provider_id}"
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.get(url, headers=self._headers())
        except httpx.HTTPError as exc:
            raise ProviderError(f"5sim cancel failed: {exc}") from exc

        if response.status_code not in (200, 404):
            raise ProviderError(f"5sim cancel failed with status {response.status_code}")


def create_sms_provider(settings: Settings) -> SMSProviderAdapter:
    """Instantiate the configured SMS provider adapter."""
    if settings.SMS_PROVIDER.strip().lower() == "5sim":
        return FiveSimProviderAdapter(api_key=settings.FIVESIM_API_KEY)
    return MockSMSProviderAdapter()
