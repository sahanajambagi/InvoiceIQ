import type {
  CalculatedFinancials,
  InvoiceExtraction,
  LineItem,
  ValidationIssue,
  ValidationResult,
  ValidationStatus,
} from '../shared/types.ts';

const MONEY_TOLERANCE = 0.02;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(dateStr: string | null | undefined): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Normalizes raw parsed JSON into the strict InvoiceExtraction contract
 * without silently correcting arithmetic mismatches.
 */
export function normalizeExtractionShape(raw: unknown): InvoiceExtraction {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const cleanStr = (v: unknown): string | null => {
    if (typeof v !== 'string') return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  };

  const cleanNum = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const num = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
    return Number.isFinite(num) ? num : null;
  };

  const rawItems = Array.isArray(obj.line_items) ? obj.line_items : [];
  const line_items: LineItem[] = rawItems.map((item) => {
    const it = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      description: cleanStr(it.description) ?? 'Unspecified item',
      quantity: cleanNum(it.quantity),
      unit_price: cleanNum(it.unit_price),
      line_total: cleanNum(it.line_total),
    };
  });

  const rawConfidence = cleanNum(obj.confidence);
  const confidence =
    rawConfidence === null ? null : Math.max(0, Math.min(1, round2(rawConfidence)));

  const rawMissing = Array.isArray(obj.missing_fields)
    ? obj.missing_fields.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];

  return {
    vendor_name: cleanStr(obj.vendor_name),
    vendor_address: cleanStr(obj.vendor_address),
    invoice_number: cleanStr(obj.invoice_number),
    invoice_date: cleanStr(obj.invoice_date),
    due_date: cleanStr(obj.due_date),
    currency: cleanStr(obj.currency)?.toUpperCase() ?? null,
    line_items,
    subtotal: cleanNum(obj.subtotal),
    tax_amount: cleanNum(obj.tax_amount),
    discount: cleanNum(obj.discount),
    grand_total: cleanNum(obj.grand_total),
    payment_terms: cleanStr(obj.payment_terms),
    missing_fields: Array.from(new Set(rawMissing)),
    confidence,
  };
}

/**
 * Pure rule-based financial and structural validation layer.
 * Distinguishes extracted values from calculated values and never alters extracted totals.
 */
export function validateInvoiceRuleBased(
  input: InvoiceExtraction,
  engine: 'pydantic-fastapi' | 'node-rule-engine' = 'node-rule-engine'
): ValidationResult {
  const data = normalizeExtractionShape(input);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const reviewSet = new Set<string>();

  // A. Line item validation (quantity * unit_price == line_total)
  const lineItemChecks: CalculatedFinancials['line_item_checks'] = [];
  let sumLineTotals = 0;
  let hasAnyLineTotal = false;

  data.line_items.forEach((item, index) => {
    const hasQty = isFiniteNumber(item.quantity);
    const hasPrice = isFiniteNumber(item.unit_price);
    const hasTotal = isFiniteNumber(item.line_total);

    if (hasTotal) {
      sumLineTotals += item.line_total!;
      hasAnyLineTotal = true;
    }

    const calculatedLineTotal =
      hasQty && hasPrice ? round2(item.quantity! * item.unit_price!) : null;

    let matches: boolean | null = null;
    if (calculatedLineTotal !== null && hasTotal) {
      const diff = Math.abs(calculatedLineTotal - item.line_total!);
      matches = diff <= MONEY_TOLERANCE;
      if (!matches) {
        errors.push({
          code: 'LINE_ITEM_MATH_MISMATCH',
          field: `line_items[${index}].line_total`,
          message: `Line item ${index + 1} ("${item.description}"): ${item.quantity} × ${item.unit_price!.toFixed(2)} = ${calculatedLineTotal.toFixed(2)}, but extracted line total is ${item.line_total!.toFixed(2)}.`,
          expected: calculatedLineTotal,
          actual: item.line_total,
        });
        reviewSet.add(`line_items[${index}].line_total`);
      }
    } else if (!hasTotal || !hasQty || !hasPrice) {
      warnings.push({
        code: 'LINE_ITEM_INCOMPLETE',
        field: `line_items[${index}]`,
        message: `Line item ${index + 1} ("${item.description}") is missing quantity, unit price, or line total.`,
      });
      reviewSet.add(`line_items[${index}]`);
    }

    lineItemChecks.push({
      index,
      description: item.description,
      extracted_line_total: item.line_total,
      calculated_line_total: calculatedLineTotal,
      matches,
    });
  });

  const lineItemsSum = hasAnyLineTotal ? round2(sumLineTotals) : null;

  // B. Subtotal validation (sum of line item totals vs subtotal)
  if (data.line_items.length === 0) {
    warnings.push({
      code: 'NO_LINE_ITEMS',
      field: 'line_items',
      message: 'No line items were extracted from this document.',
    });
    reviewSet.add('line_items');
  }

  if (lineItemsSum !== null && isFiniteNumber(data.subtotal)) {
    const subtotalDiff = Math.abs(lineItemsSum - data.subtotal);
    if (subtotalDiff > MONEY_TOLERANCE) {
      errors.push({
        code: 'SUBTOTAL_MISMATCH',
        field: 'subtotal',
        message: `Sum of line item totals is ${lineItemsSum.toFixed(2)}, which does not match extracted subtotal ${data.subtotal.toFixed(2)}.`,
        expected: lineItemsSum,
        actual: data.subtotal,
      });
      reviewSet.add('subtotal');
    }
  } else if (data.subtotal === null && data.line_items.length > 0) {
    warnings.push({
      code: 'MISSING_SUBTOTAL',
      field: 'subtotal',
      message: 'Subtotal is missing; cannot verify line-item summation against printed subtotal.',
    });
    reviewSet.add('subtotal');
  }

  // C. Grand total validation (subtotal + tax - discount == grand_total)
  const baseSubtotal = isFiniteNumber(data.subtotal)
    ? data.subtotal
    : lineItemsSum;
  const taxVal = isFiniteNumber(data.tax_amount) ? data.tax_amount : 0;
  const discountVal = isFiniteNumber(data.discount) ? data.discount : 0;
  const expectedGrandTotal =
    baseSubtotal !== null ? round2(baseSubtotal + taxVal - discountVal) : null;

  if (expectedGrandTotal !== null && isFiniteNumber(data.grand_total)) {
    const grandDiff = Math.abs(expectedGrandTotal - data.grand_total);
    if (grandDiff > MONEY_TOLERANCE) {
      errors.push({
        code: 'GRAND_TOTAL_MISMATCH',
        field: 'grand_total',
        message: `Calculated grand total (${baseSubtotal!.toFixed(2)} + ${taxVal.toFixed(2)} - ${discountVal.toFixed(2)} = ${expectedGrandTotal.toFixed(2)}) does not match extracted grand total ${data.grand_total.toFixed(2)}.`,
        expected: expectedGrandTotal,
        actual: data.grand_total,
      });
      reviewSet.add('grand_total');
    }
  }

  // D. Missing field validation
  const requiredFields: Array<{ key: keyof InvoiceExtraction; label: string; isWarningOnly?: boolean }> = [
    { key: 'vendor_name', label: 'Vendor name' },
    { key: 'invoice_number', label: 'Invoice number' },
    { key: 'invoice_date', label: 'Invoice date' },
    { key: 'currency', label: 'Currency', isWarningOnly: true },
    { key: 'subtotal', label: 'Subtotal', isWarningOnly: true },
    { key: 'grand_total', label: 'Grand total' },
  ];

  for (const req of requiredFields) {
    const val = data[req.key];
    if (val === null || val === undefined || val === '') {
      warnings.push({
        code: `MISSING_${String(req.key).toUpperCase()}`,
        field: String(req.key),
        message: `${req.label} is missing from the extracted invoice data.`,
      });
      reviewSet.add(String(req.key));
    }
  }

  // Also include any missing_fields flagged by AI
  for (const mf of data.missing_fields) {
    reviewSet.add(mf);
  }

  // E. Date validation
  if (data.invoice_date !== null) {
    if (!isValidIsoDate(data.invoice_date)) {
      errors.push({
        code: 'INVALID_INVOICE_DATE',
        field: 'invoice_date',
        message: `Invoice date "${data.invoice_date}" is not a valid YYYY-MM-DD calendar date.`,
        expected: 'YYYY-MM-DD',
        actual: data.invoice_date,
      });
      reviewSet.add('invoice_date');
    }
  }

  if (data.due_date !== null) {
    if (!isValidIsoDate(data.due_date)) {
      errors.push({
        code: 'INVALID_DUE_DATE',
        field: 'due_date',
        message: `Due date "${data.due_date}" is not a valid YYYY-MM-DD calendar date.`,
        expected: 'YYYY-MM-DD',
        actual: data.due_date,
      });
      reviewSet.add('due_date');
    } else if (
      data.invoice_date &&
      isValidIsoDate(data.invoice_date) &&
      data.due_date < data.invoice_date
    ) {
      warnings.push({
        code: 'DUE_DATE_BEFORE_INVOICE_DATE',
        field: 'due_date',
        message: `Due date (${data.due_date}) is earlier than invoice date (${data.invoice_date}).`,
      });
      reviewSet.add('due_date');
    }
  }

  // Negative financial total checks
  if (isFiniteNumber(data.grand_total) && data.grand_total < 0) {
    warnings.push({
      code: 'NEGATIVE_GRAND_TOTAL',
      field: 'grand_total',
      message: `Grand total is negative (${data.grand_total.toFixed(2)}); verify if this is a credit memo.`,
    });
    reviewSet.add('grand_total');
  }

  // F. Confidence evaluation (AI confidence indicator, not a calibrated probability)
  if (data.confidence === null) {
    warnings.push({
      code: 'MISSING_CONFIDENCE',
      field: 'confidence',
      message: 'Extractor did not report a confidence indicator; manual verification recommended.',
    });
  } else if (data.confidence < 0.8) {
    warnings.push({
      code: 'LOW_EXTRACTION_CONFIDENCE',
      field: 'confidence',
      message: `Extractor reported low uncalibrated confidence (${Math.round(data.confidence * 100)}%). Review all fields carefully.`,
    });
    reviewSet.add('confidence');
  }

  // Determine final validation status:
  // Red ('mismatch') if any calculation or format error exists;
  // Yellow ('needs_review') if no hard errors but warnings or missing critical info exist;
  // Green ('valid') if zero errors and zero warnings.
  let validation_status: ValidationStatus = 'valid';
  if (errors.length > 0) {
    validation_status = 'mismatch';
  } else if (warnings.length > 0) {
    validation_status = 'needs_review';
  }

  return {
    validation_status,
    errors,
    warnings,
    fields_requiring_review: Array.from(reviewSet),
    calculated: {
      line_items_sum: lineItemsSum,
      expected_subtotal: lineItemsSum,
      expected_grand_total: expectedGrandTotal,
      line_item_checks: lineItemChecks,
    },
    validator_engine: engine,
    validated_at: new Date().toISOString(),
  };
}
