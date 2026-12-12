import { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Eye, Loader2, Play, X } from 'lucide-react';
import { SAMPLE_INVOICES } from '../../shared/sampleInvoices.ts';
import type {
  ExtractionResponse,
  InvoiceRecord,
  SampleInvoice,
  SampleIssueCategory,
} from '../../shared/types.ts';
import { ApiClientError, requestApi } from '../utils/apiClient.ts';
import { formatMoney } from '../utils/formatters.ts';

interface SamplesViewProps {
  onSampleExtracted: (record: InvoiceRecord) => void;
}

const CATEGORY_LABELS: Record<'all' | SampleIssueCategory, string> = {
  all: 'All (15)',
  valid: 'Valid Invoices',
  grand_total_mismatch: 'Grand Total Mismatch',
  subtotal_mismatch: 'Subtotal Mismatch',
  line_item_mismatch: 'Line Item Error',
  missing_fields: 'Missing Fields',
};

export function SamplesView({ onSampleExtracted }: SamplesViewProps) {
  const [filter, setFilter] = useState<'all' | SampleIssueCategory>('all');
  const [previewSample, setPreviewSample] = useState<SampleInvoice | null>(null);
  const [runningSampleId, setRunningSampleId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredSamples = useMemo(() => {
    if (filter === 'all') return SAMPLE_INVOICES;
    return SAMPLE_INVOICES.filter((s) => s.expected_issue === filter);
  }, [filter]);

  const handleRunSampleExtraction = async (sample: SampleInvoice) => {
    setErrorMsg(null);
    setRunningSampleId(sample.id);
    let data: ExtractionResponse;
    try {
      data = await requestApi<ExtractionResponse>('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sample.raw_text,
          filename: `${sample.id}.txt`,
          sourceType: 'sample',
        }),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Unexpected error while running AI extraction on sample invoice.'
      );
      setRunningSampleId(null);
      return;
    }

    setRunningSampleId(null);
    const now = new Date().toISOString();
    const record: InvoiceRecord = {
      id: `inv_${Date.now()}_${sample.id}`,
      created_at: now,
      updated_at: now,
      source_type: 'sample',
      sample_id: sample.id,
      filename: `${sample.id} (${sample.title})`,
      mime_type: 'text/plain',
      raw_text: sample.raw_text,
      original_extracted: data.extracted,
      current_data: data.extracted,
      is_edited: false,
      validation: data.validation,
    };
    onSampleExtracted(record);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Sample Test Invoices (15 Synthetic Test Documents)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              All documents below are synthetic TEST DATA covering INR, USD, EUR, GBP, and AED across valid invoices, arithmetic discrepancies, and missing-field cases.
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-[#132B4F] whitespace-nowrap">
            TEST DATA · 15 SAMPLES
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(Object.keys(CATEGORY_LABELS) as Array<'all' | SampleIssueCategory>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === key
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {CATEGORY_LABELS[key]}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredSamples.map((sample) => {
          const isRunning = runningSampleId === sample.id;
          const isValidCase = sample.expected_issue === 'valid';
          const isMissingCase = sample.expected_issue === 'missing_fields';

          return (
            <div
              key={sample.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium text-[#132B4F]">TEST DATA · {sample.id.toUpperCase()}</span>
                  <span>{sample.category}</span>
                </div>

                <h3 className="text-sm font-semibold text-[#0B1F3A] leading-snug">
                  {sample.title}
                </h3>

                <div className="flex items-start gap-2 text-xs">
                  {isValidCase ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  ) : isMissingCase ? (
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  ) : (
                    <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  )}
                  <span
                    className={
                      isValidCase
                        ? 'text-emerald-800'
                        : isMissingCase
                        ? 'text-amber-800'
                        : 'text-red-800'
                    }
                  >
                    {sample.issue_summary}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>{sample.ground_truth.currency ?? '—'}</span>
                  <span className="font-semibold text-slate-800">
                    {formatMoney(sample.ground_truth.grand_total, sample.ground_truth.currency)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewSample(sample)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  disabled={runningSampleId !== null}
                  onClick={() => void handleRunSampleExtraction(sample)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Test Extract</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Raw Sample Document Preview Modal */}
      {previewSample && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewSample.title}`}
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-blue-700 font-semibold">
                  TEST DATA · {previewSample.id.toUpperCase()}
                </div>
                <h3 className="text-base font-semibold text-[#0B1F3A]">{previewSample.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSample(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-auto bg-[#F8FAFC] flex-1">
              <pre className="bg-white border border-slate-200 rounded-lg p-4 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                {previewSample.raw_text}
              </pre>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => setPreviewSample(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={runningSampleId !== null}
                onClick={() => {
                  const s = previewSample;
                  setPreviewSample(null);
                  void handleRunSampleExtraction(s);
                }}
                className="px-4 py-2 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] cursor-pointer"
              >
                Run AI Extraction & Review
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
