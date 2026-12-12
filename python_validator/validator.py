"""Rule-based financial validation layer backed by Pydantic schemas."""

from datetime import datetime, timezone
import re
from typing import List, Set

from schemas import (
    CalculatedFinancials,
    InvoiceExtraction,
    LineItemCheck,
    ValidationIssue,
    ValidationResult,
)

MONEY_TOLERANCE = 0.02
ISO_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _round2(value: float) -> float:
    return round(value, 2)


def is_valid_iso_date(date_str: str | None) -> bool:
    if not date_str or not ISO_DATE_PATTERN.match(date_str.strip()):
        return False
    try:
        datetime.strptime(date_str.strip(), "%Y-%m-%d")
        return True
    except ValueError:
        return False


def validate_invoice(invoice: InvoiceExtraction) -> ValidationResult:
    errors: List[ValidationIssue] = []
    warnings: List[ValidationIssue] = []
    review_fields: Set[str] = set()

    # A. Line item validation (quantity * unit_price == line_total)
    line_item_checks: List[LineItemCheck] = []
    sum_line_totals = 0.0
    has_any_line_total = False

    for idx, item in enumerate(invoice.line_items):
        if item.line_total is not None:
            sum_line_totals += item.line_total
            has_any_line_total = True

        calc_total = (
            _round2(item.quantity * item.unit_price)
            if item.quantity is not None and item.unit_price is not None
            else None
        )

        matches: bool | None = None
        if calc_total is not None and item.line_total is not None:
            matches = abs(calc_total - item.line_total) <= MONEY_TOLERANCE
            if not matches:
                errors.append(
                    ValidationIssue(
                        code="LINE_ITEM_MATH_MISMATCH",
                        field=f"line_items[{idx}].line_total",
                        message=(
                            f'Line item {idx + 1} ("{item.description}"): '
                            f"{item.quantity} * {item.unit_price:.2f} = {calc_total:.2f}, "
                            f"but extracted line total is {item.line_total:.2f}."
                        ),
                        expected=calc_total,
                        actual=item.line_total,
                    )
                )
                review_fields.add(f"line_items[{idx}].line_total")
        else:
            warnings.append(
                ValidationIssue(
                    code="LINE_ITEM_INCOMPLETE",
                    field=f"line_items[{idx}]",
                    message=(
                        f'Line item {idx + 1} ("{item.description}") is missing '
                        "quantity, unit price, or line total."
                    ),
                )
            )
            review_fields.add(f"line_items[{idx}]")

        line_item_checks.append(
            LineItemCheck(
                index=idx,
                description=item.description,
                extracted_line_total=item.line_total,
                calculated_line_total=calc_total,
                matches=matches,
            )
        )

    line_items_sum = _round2(sum_line_totals) if has_any_line_total else None

    # B. Subtotal validation
    if len(invoice.line_items) == 0:
        warnings.append(
            ValidationIssue(
                code="NO_LINE_ITEMS",
                field="line_items",
                message="No line items were extracted from this document.",
            )
        )
        review_fields.add("line_items")

    if line_items_sum is not None and invoice.subtotal is not None:
        if abs(line_items_sum - invoice.subtotal) > MONEY_TOLERANCE:
            errors.append(
                ValidationIssue(
                    code="SUBTOTAL_MISMATCH",
                    field="subtotal",
                    message=(
                        f"Sum of line item totals is {line_items_sum:.2f}, "
                        f"which does not match extracted subtotal {invoice.subtotal:.2f}."
                    ),
                    expected=line_items_sum,
                    actual=invoice.subtotal,
                )
            )
            review_fields.add("subtotal")
    elif invoice.subtotal is None and len(invoice.line_items) > 0:
        warnings.append(
            ValidationIssue(
                code="MISSING_SUBTOTAL",
                field="subtotal",
                message="Subtotal is missing; cannot verify line-item summation.",
            )
        )
        review_fields.add("subtotal")

    # C. Grand total validation (subtotal + tax - discount == grand_total)
    base_subtotal = invoice.subtotal if invoice.subtotal is not None else line_items_sum
    tax_val = invoice.tax_amount if invoice.tax_amount is not None else 0.0
    discount_val = invoice.discount if invoice.discount is not None else 0.0
    expected_grand_total = (
        _round2(base_subtotal + tax_val - discount_val)
        if base_subtotal is not None
        else None
    )

    if expected_grand_total is not None and invoice.grand_total is not None:
        if abs(expected_grand_total - invoice.grand_total) > MONEY_TOLERANCE:
            errors.append(
                ValidationIssue(
                    code="GRAND_TOTAL_MISMATCH",
                    field="grand_total",
                    message=(
                        f"Calculated grand total ({base_subtotal:.2f} + {tax_val:.2f} - "
                        f"{discount_val:.2f} = {expected_grand_total:.2f}) does not match "
                        f"extracted grand total {invoice.grand_total:.2f}."
                    ),
                    expected=expected_grand_total,
                    actual=invoice.grand_total,
                )
            )
            review_fields.add("grand_total")

    # D. Missing critical fields
    required_checks = [
        ("vendor_name", "Vendor name", invoice.vendor_name),
        ("invoice_number", "Invoice number", invoice.invoice_number),
        ("invoice_date", "Invoice date", invoice.invoice_date),
        ("currency", "Currency", invoice.currency),
        ("subtotal", "Subtotal", invoice.subtotal),
        ("grand_total", "Grand total", invoice.grand_total),
    ]
    for key, label, val in required_checks:
        if val is None or (isinstance(val, str) and not val.strip()):
            warnings.append(
                ValidationIssue(
                    code=f"MISSING_{key.upper()}",
                    field=key,
                    message=f"{label} is missing from the extracted invoice data.",
                )
            )
            review_fields.add(key)

    for mf in invoice.missing_fields:
        review_fields.add(mf)

    # E. Date validation
    if invoice.invoice_date is not None and not is_valid_iso_date(invoice.invoice_date):
        errors.append(
            ValidationIssue(
                code="INVALID_INVOICE_DATE",
                field="invoice_date",
                message=f'Invoice date "{invoice.invoice_date}" is not a valid YYYY-MM-DD calendar date.',
                expected="YYYY-MM-DD",
                actual=invoice.invoice_date,
            )
        )
        review_fields.add("invoice_date")

    if invoice.due_date is not None:
        if not is_valid_iso_date(invoice.due_date):
            errors.append(
                ValidationIssue(
                    code="INVALID_DUE_DATE",
                    field="due_date",
                    message=f'Due date "{invoice.due_date}" is not a valid YYYY-MM-DD calendar date.',
                    expected="YYYY-MM-DD",
                    actual=invoice.due_date,
                )
            )
            review_fields.add("due_date")
        elif (
            invoice.invoice_date is not None
            and is_valid_iso_date(invoice.invoice_date)
            and invoice.due_date < invoice.invoice_date
        ):
            warnings.append(
                ValidationIssue(
                    code="DUE_DATE_BEFORE_INVOICE_DATE",
                    field="due_date",
                    message=f"Due date ({invoice.due_date}) precedes invoice date ({invoice.invoice_date}).",
                )
            )
            review_fields.add("due_date")

    # F. Confidence indicator check (not a calibrated probability)
    if invoice.confidence is None:
        warnings.append(
            ValidationIssue(
                code="MISSING_CONFIDENCE",
                field="confidence",
                message="Extractor did not report a confidence indicator.",
            )
        )
    elif invoice.confidence < 0.8:
        warnings.append(
            ValidationIssue(
                code="LOW_EXTRACTION_CONFIDENCE",
                field="confidence",
                message=(
                    f"Extractor reported low uncalibrated confidence "
                    f"({round(invoice.confidence * 100)}%). Review all fields carefully."
                ),
            )
        )
        review_fields.add("confidence")

    status = "valid"
    if errors:
        status = "mismatch"
    elif warnings:
        status = "needs_review"

    return ValidationResult(
        validation_status=status,
        errors=errors,
        warnings=warnings,
        fields_requiring_review=sorted(review_fields),
        calculated=CalculatedFinancials(
            line_items_sum=line_items_sum,
            expected_subtotal=line_items_sum,
            expected_grand_total=expected_grand_total,
            line_item_checks=line_item_checks,
        ),
        validated_at=datetime.now(timezone.utc).isoformat(),
    )
