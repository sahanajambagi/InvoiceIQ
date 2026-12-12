import type {
  EvaluationSummary,
  FieldComparison,
  InvoiceExtraction,
  SampleEvaluationResult,
  SampleInvoice,
} from '../shared/types.ts';
import { extractInvoiceFromText } from './geminiExtractor.ts';
import { validateInvoice } from './validationBridge.ts';

function normStr(v: string | null | undefined): string {
  if (!v) return '';
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

function compareStrings(expected: string | null, extracted: string | null): boolean {
  if (expected === null && extracted === null) return true;
  if (expected === null || extracted === null) return false;
  const a = normStr(expected);
  const b = normStr(extracted);
  return a === b || a.includes(b) || b.includes(a);
}

function compareExactIds(expected: string | null, extracted: string | null): boolean {
  if (expected === null && extracted === null) return true;
  if (expected === null || extracted === null) return false;
  return normStr(expected) === normStr(extracted);
}

function compareDates(expected: string | null, extracted: string | null): boolean {
  if (expected === null && extracted === null) return true;
  if (expected === null || extracted === null) return false;
  return expected.trim() === extracted.trim();
}

function compareNumbers(expected: number | null, extracted: number | null): boolean {
  if (expected === null && extracted === null) return true;
  if (expected === null || extracted === null) return false;
  return Math.abs(expected - extracted) <= 0.02;
}

/**
 * Compares an extracted invoice against known ground truth for a sample invoice
 * and computes per-field accuracy metrics.
 */
export function evaluateExtractionAgainstGroundTruth(
  sample: SampleInvoice,
  extracted: InvoiceExtraction
): Omit<SampleEvaluationResult, 'validation'> {
  const gt = sample.ground_truth;
  const comparisons: FieldComparison[] = [];

  const vendorMatched = compareStrings(gt.vendor_name, extracted.vendor_name);
  comparisons.push({
    field: 'vendor_name',
    expected: gt.vendor_name,
    extracted: extracted.vendor_name,
    matched: vendorMatched,
  });

  const invoiceNumMatched = compareExactIds(gt.invoice_number, extracted.invoice_number);
  comparisons.push({
    field: 'invoice_number',
    expected: gt.invoice_number,
    extracted: extracted.invoice_number,
    matched: invoiceNumMatched,
  });

  const invoiceDateMatched = compareDates(gt.invoice_date, extracted.invoice_date);
  comparisons.push({
    field: 'invoice_date',
    expected: gt.invoice_date,
    extracted: extracted.invoice_date,
    matched: invoiceDateMatched,
  });

  const dueDateMatched = compareDates(gt.due_date, extracted.due_date);
  comparisons.push({
    field: 'due_date',
    expected: gt.due_date,
    extracted: extracted.due_date,
    matched: dueDateMatched,
  });

  const currencyMatched = compareExactIds(gt.currency, extracted.currency);
  comparisons.push({
    field: 'currency',
    expected: gt.currency,
    extracted: extracted.currency,
    matched: currencyMatched,
  });

  const subtotalMatched = compareNumbers(gt.subtotal, extracted.subtotal);
  comparisons.push({
    field: 'subtotal',
    expected: gt.subtotal,
    extracted: extracted.subtotal,
    matched: subtotalMatched,
  });

  const taxMatched = compareNumbers(gt.tax_amount, extracted.tax_amount);
  comparisons.push({
    field: 'tax_amount',
    expected: gt.tax_amount,
    extracted: extracted.tax_amount,
    matched: taxMatched,
  });

  const discountMatched = compareNumbers(gt.discount, extracted.discount);
  comparisons.push({
    field: 'discount',
    expected: gt.discount,
    extracted: extracted.discount,
    matched: discountMatched,
  });

  const grandTotalMatched = compareNumbers(gt.grand_total, extracted.grand_total);
  comparisons.push({
    field: 'grand_total',
    expected: gt.grand_total,
    extracted: extracted.grand_total,
    matched: grandTotalMatched,
  });

  // Evaluate each ground-truth line item's 4 fields (description, quantity, unit_price, line_total)
  let lineItemsCorrect = 0;
  let lineItemsTotal = 0;

  gt.line_items.forEach((gtItem, idx) => {
    const exItem = extracted.line_items[idx];
    const descOk = exItem ? compareStrings(gtItem.description, exItem.description) : false;
    const qtyOk = exItem ? compareNumbers(gtItem.quantity, exItem.quantity) : false;
    const priceOk = exItem ? compareNumbers(gtItem.unit_price, exItem.unit_price) : false;
    const totalOk = exItem ? compareNumbers(gtItem.line_total, exItem.line_total) : false;

    comparisons.push(
      { field: `line_items[${idx}].description`, expected: gtItem.description, extracted: exItem?.description ?? null, matched: descOk },
      { field: `line_items[${idx}].quantity`, expected: gtItem.quantity, extracted: exItem?.quantity ?? null, matched: qtyOk },
      { field: `line_items[${idx}].unit_price`, expected: gtItem.unit_price, extracted: exItem?.unit_price ?? null, matched: priceOk },
      { field: `line_items[${idx}].line_total`, expected: gtItem.line_total, extracted: exItem?.line_total ?? null, matched: totalOk }
    );

    lineItemsTotal += 4;
    if (descOk) lineItemsCorrect++;
    if (qtyOk) lineItemsCorrect++;
    if (priceOk) lineItemsCorrect++;
    if (totalOk) lineItemsCorrect++;
  });

  const correctFields = comparisons.filter((c) => c.matched).length;
  const totalFields = comparisons.length;

  return {
    sample_id: sample.id,
    title: sample.title,
    expected_issue: sample.expected_issue,
    status: 'completed',
    extracted,
    field_comparisons: comparisons,
    correct_fields: correctFields,
    total_fields: totalFields,
    vendor_matched: vendorMatched,
    invoice_number_matched: invoiceNumMatched,
    date_matched: invoiceDateMatched && dueDateMatched,
    line_items_correct: lineItemsCorrect,
    line_items_total: lineItemsTotal,
    tax_matched: taxMatched,
    grand_total_matched: grandTotalMatched,
    exact_all_fields: correctFields === totalFields,
  };
}

/**
 * Runs real Gemini extraction and validation on a single sample invoice.
 */
export async function evaluateSingleSample(sample: SampleInvoice): Promise<SampleEvaluationResult> {
  try {
    const extracted = await extractInvoiceFromText(sample.raw_text);
    const validation = await validateInvoice(extracted);
    const evalMetrics = evaluateExtractionAgainstGroundTruth(sample, extracted);
    return {
      ...evalMetrics,
      validation,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      sample_id: sample.id,
      title: sample.title,
      expected_issue: sample.expected_issue,
      status: 'error',
      error_message: message,
      field_comparisons: [],
      correct_fields: 0,
      total_fields: 0,
      vendor_matched: false,
      invoice_number_matched: false,
      date_matched: false,
      line_items_correct: 0,
      line_items_total: 0,
      tax_matched: false,
      grand_total_matched: false,
      exact_all_fields: false,
    };
  }
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round(((num / den) * 100 + Number.EPSILON) * 10) / 10;
}

/**
 * Aggregates individual sample evaluation results into the required EvaluationSummary.
 */
export function aggregateEvaluationSummary(results: SampleEvaluationResult[]): EvaluationSummary {
  const completed = results.filter((r) => r.status === 'completed');
  const tested = completed.length;

  const vendorHits = completed.filter((r) => r.vendor_matched).length;
  const invNumHits = completed.filter((r) => r.invoice_number_matched).length;
  const dateHits = completed.filter((r) => r.date_matched).length;
  const taxHits = completed.filter((r) => r.tax_matched).length;
  const grandTotalHits = completed.filter((r) => r.grand_total_matched).length;

  const lineCorrect = completed.reduce((acc, r) => acc + r.line_items_correct, 0);
  const lineTotal = completed.reduce((acc, r) => acc + r.line_items_total, 0);

  const totalFieldsMatched = completed.reduce((acc, r) => acc + r.correct_fields, 0);
  const totalFieldsEvaluated = completed.reduce((acc, r) => acc + r.total_fields, 0);

  const correctExtractions = completed.filter((r) => r.exact_all_fields).length;
  const mismatchesDetected = completed.filter(
    (r) => r.validation && r.validation.validation_status !== 'valid'
  ).length;

  return {
    run_at: new Date().toISOString(),
    invoices_tested: tested,
    correct_extractions: correctExtractions,
    mismatches_detected: mismatchesDetected,
    vendor_name_accuracy: pct(vendorHits, tested),
    invoice_number_accuracy: pct(invNumHits, tested),
    date_accuracy: pct(dateHits, tested),
    line_item_accuracy: pct(lineCorrect, lineTotal),
    tax_accuracy: pct(taxHits, tested),
    grand_total_accuracy: pct(grandTotalHits, tested),
    overall_field_accuracy: pct(totalFieldsMatched, totalFieldsEvaluated),
    total_fields_evaluated: totalFieldsEvaluated,
    total_fields_matched: totalFieldsMatched,
    results,
  };
}
