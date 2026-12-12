import type { EvaluationSummary, InvoiceRecord } from '../../shared/types.ts';

const HISTORY_KEY = 'invoiceiq_history_v1';
const EVAL_KEY = 'invoiceiq_evaluation_v1';

export function loadInvoiceHistory(): InvoiceRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InvoiceRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveInvoiceHistory(records: InvoiceRecord[]): void {
  try {
    // Strip large binary PDF/image data URLs beyond the most recent 10 items to stay safely within localStorage quota
    const trimmed = records.slice(0, 40).map((rec, index) => {
      if (index >= 10 && rec.preview_data_url && rec.preview_data_url.length > 80_000) {
        return { ...rec, preview_data_url: undefined };
      }
      return rec;
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // If quota is still exceeded, persist without binary previews
    try {
      const compact = records.slice(0, 25).map((r) => ({ ...r, preview_data_url: undefined }));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failures silently
    }
  }
}

export function loadEvaluationSummary(): EvaluationSummary | null {
  try {
    const raw = localStorage.getItem(EVAL_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EvaluationSummary;
  } catch {
    return null;
  }
}

export function saveEvaluationSummary(summary: EvaluationSummary | null): void {
  try {
    if (!summary) {
      localStorage.removeItem(EVAL_KEY);
    } else {
      localStorage.setItem(EVAL_KEY, JSON.stringify(summary));
    }
  } catch {
    // Ignore storage failures
  }
}
