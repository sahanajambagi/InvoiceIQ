import { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Play,
  Trash2,
} from 'lucide-react';
import { SAMPLE_INVOICES } from '../../shared/sampleInvoices.ts';
import type { EvaluationSummary, SampleEvaluationResult } from '../../shared/types.ts';
import { ApiClientError, requestApi } from '../utils/apiClient.ts';
import { formatTimestamp } from '../utils/formatters.ts';

interface EvaluationViewProps {
  summary: EvaluationSummary | null;
  onSummaryChange: (summary: EvaluationSummary | null) => void;
}

function pct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round(((num / den) * 100 + Number.EPSILON) * 10) / 10;
}

function buildClientSummary(results: SampleEvaluationResult[]): EvaluationSummary {
  const completed = results.filter((r) => r.status === 'completed');
  const tested = completed.length;
  const vendorHits = completed.filter((r) => r.vendor_matched).length;
  const invNumHits = completed.filter((r) => r.invoice_number_matched).length;
  const dateHits = completed.filter((r) => r.date_matched).length;
  const taxHits = completed.filter((r) => r.tax_matched).length;
  const grandHits = completed.filter((r) => r.grand_total_matched).length;

  const lineCorrect = completed.reduce((acc, r) => acc + r.line_items_correct, 0);
  const lineTotal = completed.reduce((acc, r) => acc + r.line_items_total, 0);

  const matchedFields = completed.reduce((acc, r) => acc + r.correct_fields, 0);
  const totalFields = completed.reduce((acc, r) => acc + r.total_fields, 0);

  return {
    run_at: new Date().toISOString(),
    invoices_tested: tested,
    correct_extractions: completed.filter((r) => r.exact_all_fields).length,
    mismatches_detected: completed.filter(
      (r) => r.validation && r.validation.validation_status !== 'valid'
    ).length,
    vendor_name_accuracy: pct(vendorHits, tested),
    invoice_number_accuracy: pct(invNumHits, tested),
    date_accuracy: pct(dateHits, tested),
    line_item_accuracy: pct(lineCorrect, lineTotal),
    tax_accuracy: pct(taxHits, tested),
    grand_total_accuracy: pct(grandHits, tested),
    overall_field_accuracy: pct(matchedFields, totalFields),
    total_fields_evaluated: totalFields,
    total_fields_matched: matchedFields,
    results,
  };
}

export function EvaluationView({ summary, onSummaryChange }: EvaluationViewProps) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; label: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const runEvaluation = async (count: number) => {
    setErrorMsg(null);
    setRunning(true);
    const targets = SAMPLE_INVOICES.slice(0, count);
    const collected: SampleEvaluationResult[] = [];

    try {
      for (let i = 0; i < targets.length; i++) {
        const sample = targets[i];
        setProgress({
          current: i + 1,
          total: targets.length,
          label: sample.title,
        });

        const singleResult = await requestApi<SampleEvaluationResult>('/api/evaluate-single', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sampleId: sample.id }),
        });

        collected.push(singleResult);
        onSummaryChange(buildClientSummary([...collected]));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unexpected error while running live Gemini evaluation.'
      );
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-semibold text-[#0B1F3A]">
              Field-Level Extraction Accuracy & Ground-Truth Evaluation
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Executes live Gemini AI extraction across the 15 ground-truthed sample invoices and computes real accuracy using:
            </p>
            <p className="font-mono text-xs text-[#132B4F] bg-blue-50/70 border border-blue-100 rounded-md px-3 py-1.5 w-fit">
              Field Accuracy = (Correctly Extracted Field Values / Total Expected Field Values) × 100
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={running}
              onClick={() => void runEvaluation(5)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#132B4F] hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run 5-Sample Benchmark</span>
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => void runEvaluation(SAMPLE_INVOICES.length)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {running ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Running Live Test...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Full 15-Invoice Evaluation</span>
                </>
              )}
            </button>
            {summary && !running && (
              <button
                type="button"
                onClick={() => onSummaryChange(null)}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 cursor-pointer"
                title="Clear Evaluation Results"
                aria-label="Clear evaluation results"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {progress && (
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-700 font-medium">
              <span>
                Extracting & comparing sample {progress.current} of {progress.total}: {progress.label}
              </span>
              <span className="font-mono tabular-nums">
                {Math.round((progress.current / progress.total) * 100)}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#132B4F] transition-all duration-200"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {!summary ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            No evaluation benchmark has been executed yet.
          </p>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Accuracy percentages are computed strictly from real Gemini API responses compared against sample ground-truth records. Click "Run Full 15-Invoice Evaluation" above to measure live accuracy.
          </p>
        </div>
      ) : (
        <>
          {/* Summary Counts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Overall Field-Level Accuracy</div>
              <div className="mt-2 text-3xl font-semibold text-[#0B1F3A] font-mono tabular-nums">
                {summary.overall_field_accuracy}%
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {summary.total_fields_matched} / {summary.total_fields_evaluated} fields matched
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Invoices Tested</div>
              <div className="mt-2 text-3xl font-semibold text-[#0B1F3A] font-mono tabular-nums">
                {summary.invoices_tested}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Last run: {formatTimestamp(summary.run_at)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Exact Full-Document Extractions</div>
              <div className="mt-2 text-3xl font-semibold text-[#16A34A] font-mono tabular-nums">
                {summary.correct_extractions}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                100% of expected fields matched ground truth
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Mismatches / Warnings Detected</div>
              <div className="mt-2 text-3xl font-semibold text-[#D97706] font-mono tabular-nums">
                {summary.mismatches_detected}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Flagged by rule-based validation layer
              </div>
            </div>
          </div>

          {/* Per-Field Accuracy Breakdown */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-[#0B1F3A] mb-4">
              Field-by-Field Extraction Accuracy Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Vendor Name Accuracy', value: summary.vendor_name_accuracy },
                { label: 'Invoice Number Accuracy', value: summary.invoice_number_accuracy },
                { label: 'Date Accuracy (Issue & Due)', value: summary.date_accuracy },
                { label: 'Line Item Accuracy', value: summary.line_item_accuracy },
                { label: 'Tax Amount Accuracy', value: summary.tax_accuracy },
                { label: 'Grand Total Accuracy', value: summary.grand_total_accuracy },
              ].map((metric) => (
                <div key={metric.label} className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>{metric.label}</span>
                    <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {metric.value}%
                    </span>
                  </div>
                  <div className="mt-2.5 w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8]"
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-Sample Results Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-[#0B1F3A]">
                Per-Sample Field Comparison Results
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any row to inspect expected ground truth vs. actual Gemini-extracted field values.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {summary.results.map((res) => {
                const isOpen = expandedRow === res.sample_id;
                const rowAcc = pct(res.correct_fields, res.total_fields);

                return (
                  <div key={res.sample_id}>
                    <button
                      type="button"
                      onClick={() => setExpandedRow(isOpen ? null : res.sample_id)}
                      className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-blue-50/30 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="font-mono text-xs text-slate-500 shrink-0">
                          {res.sample_id.toUpperCase()}
                        </span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {res.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs shrink-0">
                        {res.status === 'error' ? (
                          <span className="text-[#DC2626] font-medium">
                            Error: {res.error_message}
                          </span>
                        ) : (
                          <>
                            <span className="font-mono tabular-nums text-slate-600">
                              {res.correct_fields}/{res.total_fields} fields ({rowAcc}%)
                            </span>
                            {res.exact_all_fields ? (
                              <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Exact Match</span>
                              </span>
                            ) : (
                              <span className="text-amber-700 font-medium">Partial Match</span>
                            )}
                          </>
                        )}
                      </div>
                    </button>

                    {isOpen && res.field_comparisons.length > 0 && (
                      <div className="px-5 pb-4 bg-[#F8FAFC] border-t border-slate-100">
                        <div className="mt-3 overflow-x-auto bg-white border border-slate-200 rounded-lg">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                                <th className="py-2 px-3">Field</th>
                                <th className="py-2 px-3">Expected (Ground Truth)</th>
                                <th className="py-2 px-3">Extracted (Gemini)</th>
                                <th className="py-2 px-3 text-right">Match</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono">
                              {res.field_comparisons.map((fc) => (
                                <tr key={fc.field} className={fc.matched ? '' : 'bg-red-50/50'}>
                                  <td className="py-2 px-3 text-slate-700">{fc.field}</td>
                                  <td className="py-2 px-3 text-slate-800">
                                    {fc.expected === null ? 'null' : String(fc.expected)}
                                  </td>
                                  <td className="py-2 px-3 text-slate-800">
                                    {fc.extracted === null ? 'null' : String(fc.extracted)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-sans font-semibold">
                                    {fc.matched ? (
                                      <span className="text-[#16A34A]">Pass</span>
                                    ) : (
                                      <span className="text-[#DC2626]">Diff</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
