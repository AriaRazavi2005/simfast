from pydantic import BaseModel, ConfigDict


class CatalogItem(BaseModel):
    """Public service tariff representation matching OpenAPI CatalogItem schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    service_code: str
    service_name: str
    country_code: str
    country_name: str
    operator_name: str
    price_toman: int
    stock_count: int
    success_rate: float
