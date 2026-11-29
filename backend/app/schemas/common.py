from pydantic import BaseModel


class ErrorResponse(BaseModel):
    """Standardized error payload matching the OpenAPI contract."""

    error_code: str
    message: str
