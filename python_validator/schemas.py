"""Pydantic v2 data schemas for InvoiceIQ structured extraction and validation."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class LineItem(BaseModel):
    description: str = Field(..., min_length=1, description="Item or service description")
    quantity: Optional[float] = Field(default=None, description="Billed quantity")
    unit_price: Optional[float] = Field(default=None, description="Unit price per item")
    line_total: Optional[float] = Field(default=None, description="Printed line total")

    @field_validator("description", mode="before")
    @classmethod
    def strip_description(cls, value: object) -> str:
        if isinstance(value, str) and value.strip():
            return value.strip()
        return "Unspecified item"


class InvoiceExtraction(BaseModel):
    vendor_name: Optional[str] = None
    vendor_address: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    currency: Optional[str] = None
    line_items: List[LineItem] = Field(default_factory=list)
    subtotal: Optional[float] = None
    tax_amount: Optional[float] = None
    discount: Optional[float] = None
    grand_total: Optional[float] = None
    payment_terms: Optional[str] = None
    missing_fields: List[str] = Field(default_factory=list)
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)

    @field_validator("currency", mode="before")
    @classmethod
    def normalize_currency(cls, value: object) -> Optional[str]:
        if isinstance(value, str) and value.strip():
            return value.strip().upper()
        return None


class ValidationIssue(BaseModel):
    code: str
    field: str
    message: str
    expected: Optional[float | str] = None
    actual: Optional[float | str] = None


class LineItemCheck(BaseModel):
    index: int
    description: str
    extracted_line_total: Optional[float] = None
    calculated_line_total: Optional[float] = None
    matches: Optional[bool] = None


class CalculatedFinancials(BaseModel):
    line_items_sum: Optional[float] = None
    expected_subtotal: Optional[float] = None
    expected_grand_total: Optional[float] = None
    line_item_checks: List[LineItemCheck] = Field(default_factory=list)


class ValidationResult(BaseModel):
    validation_status: Literal["valid", "mismatch", "needs_review"]
    errors: List[ValidationIssue]
    warnings: List[ValidationIssue]
    fields_requiring_review: List[str]
    calculated: CalculatedFinancials
    validator_engine: Literal["pydantic-fastapi"] = "pydantic-fastapi"
    validated_at: str
