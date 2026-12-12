/**
 * Shared TypeScript types and fixed JSON schema contracts for InvoiceIQ.
 * Keeps frontend, Node.js server, and Python Pydantic schema aligned.
 */

export interface LineItem {
  description: string;
  quantity: number | null;
  unit_price: number | null;
  line_total: number | null;
}

export interface InvoiceExtraction {
  vendor_name: string | null;
  vendor_address: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  currency: string | null;
  line_items: LineItem[];
  subtotal: number | null;
  tax_amount: number | null;
  discount: number | null;
  grand_total: number | null;
  payment_terms: string | null;
  missing_fields: string[];
  /**
   * Uncalibrated model confidence estimate in [0, 1] reported by the extractor.
   * Must never be presented as a calibrated statistical probability.
   */
  confidence: number | null;
}

export type ValidationStatus = 'valid' | 'mismatch' | 'needs_review';

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
  expected?: number | string | null;
  actual?: number | string | null;
}

export interface CalculatedFinancials {
  line_items_sum: number | null;
  expected_subtotal: number | null;
  expected_grand_total: number | null;
  line_item_checks: Array<{
    index: number;
    description: string;
    extracted_line_total: number | null;
    calculated_line_total: number | null;
    matches: boolean | null;
  }>;
}

export interface ValidationResult {
  validation_status: ValidationStatus;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  fields_requiring_review: string[];
  calculated: CalculatedFinancials;
  validator_engine: 'pydantic-fastapi' | 'node-rule-engine';
  validated_at: string;
}

export interface ExtractionResponse {
  extracted: InvoiceExtraction;
  validation: ValidationResult;
  source_meta: {
    input_type: 'pdf' | 'image' | 'text' | 'sample';
    filename: string;
    mime_type: string | null;
    size_bytes: number | null;
    model_used: string;
  };
}

export interface InvoiceRecord {
  id: string;
  created_at: string;
  updated_at: string;
  source_type: 'pdf' | 'image' | 'text' | 'sample';
  filename: string;
  sample_id?: string;
  /** Original source text or preview data URL (stored locally in browser session/history) */
  preview_data_url?: string;
  raw_text?: string;
  mime_type?: string | null;
  /** Original untouched AI extraction */
  original_extracted: InvoiceExtraction;
  /** Current working / user-edited extraction */
  current_data: InvoiceExtraction;
  /** Whether the user has manually edited values */
  is_edited: boolean;
  validation: ValidationResult;
}

export type SampleIssueCategory =
  | 'valid'
  | 'grand_total_mismatch'
  | 'subtotal_mismatch'
  | 'line_item_mismatch'
  | 'missing_fields';

export interface SampleInvoice {
  id: string;
  title: string;
  category: string;
  layout_style: 'corporate_gst' | 'thermal_pos' | 'saas_modern' | 'freight_bill' | 'freelance_minimal' | 'wholesale_ledger';
  expected_issue: SampleIssueCategory;
  issue_summary: string;
  is_test_data: true;
  raw_text: string;
  ground_truth: InvoiceExtraction;
}

export interface FieldComparison {
  field: string;
  expected: string | number | null;
  extracted: string | number | null;
  matched: boolean;
}

export interface SampleEvaluationResult {
  sample_id: string;
  title: string;
  expected_issue: SampleIssueCategory;
  status: 'completed' | 'error';
  error_message?: string;
  extracted?: InvoiceExtraction;
  validation?: ValidationResult;
  field_comparisons: FieldComparison[];
  correct_fields: number;
  total_fields: number;
  vendor_matched: boolean;
  invoice_number_matched: boolean;
  date_matched: boolean;
  line_items_correct: number;
  line_items_total: number;
  tax_matched: boolean;
  grand_total_matched: boolean;
  exact_all_fields: boolean;
}

export interface EvaluationSummary {
  run_at: string;
  invoices_tested: number;
  correct_extractions: number;
  mismatches_detected: number;
  vendor_name_accuracy: number;
  invoice_number_accuracy: number;
  date_accuracy: number;
  line_item_accuracy: number;
  tax_accuracy: number;
  grand_total_accuracy: number;
  overall_field_accuracy: number;
  total_fields_evaluated: number;
  total_fields_matched: number;
  results: SampleEvaluationResult[];
}
