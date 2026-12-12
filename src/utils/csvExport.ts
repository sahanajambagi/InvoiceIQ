import type { InvoiceRecord } from '../../shared/types.ts';

/**
 * Escapes a single CSV field according to RFC 4180 and neutralizes
 * spreadsheet formula injection characters (=, +, -, @).
 */
function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a downloadable CSV containing invoice details, line item details,
 * validation status, and edit status, reflecting the user's latest corrected values.
 */
export function buildInvoiceCsv(record: InvoiceRecord): string {
  const d = record.current_data;
  const v = record.validation;

  const headers = [
    'Record ID',
    'Source Filename',
    'Data State',
    'Vendor Name',
    'Vendor Address',
    'Invoice Number',
    'Invoice Date',
    'Due Date',
    'Currency',
    'Payment Terms',
    'Line Item #',
    'Item Description',
    'Quantity',
    'Unit Price',
    'Line Total (Extracted)',
    'Line Total (Calculated)',
    'Subtotal (Extracted)',
    'Subtotal (Calculated)',
    'Tax Amount',
    'Discount',
    'Grand Total (Extracted)',
    'Grand Total (Calculated)',
    'Confidence (Uncalibrated)',
    'Validation Status',
    'Validation Errors',
    'Validation Warnings',
  ];

  const errorSummary = v.errors.map((e) => e.message).join(' | ');
  const warningSummary = v.warnings.map((w) => w.message).join(' | ');
  const dataState = record.is_edited ? 'User Edited' : 'Original AI Extraction';

  const items = d.line_items.length > 0 ? d.line_items : [
    { description: '(No line items)', quantity: null, unit_price: null, line_total: null },
  ];

  const rows = items.map((item, idx) => {
    const check = v.calculated.line_item_checks[idx];
    return [
      record.id,
      record.filename,
      dataState,
      d.vendor_name,
      d.vendor_address,
      d.invoice_number,
      d.invoice_date,
      d.due_date,
      d.currency,
      d.payment_terms,
      idx + 1,
      item.description,
      item.quantity,
      item.unit_price,
      item.line_total,
      check?.calculated_line_total ?? '',
      d.subtotal,
      v.calculated.expected_subtotal,
      d.tax_amount,
      d.discount,
      d.grand_total,
      v.calculated.expected_grand_total,
      d.confidence,
      v.validation_status,
      errorSummary,
      warningSummary,
    ].map(escapeCsvCell).join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function downloadInvoiceCsv(record: InvoiceRecord): void {
  const csv = buildInvoiceCsv(record);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeInv = (record.current_data.invoice_number || record.id)
    .replace(/[^a-zA-Z0-9_-]+/g, '_');
  link.href = url;
  link.download = `invoiceiq_${safeInv}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
