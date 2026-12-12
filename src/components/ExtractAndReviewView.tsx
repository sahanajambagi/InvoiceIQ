import { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  ExtractionResponse,
  InvoiceExtraction,
  InvoiceRecord,
  LineItem,
  ValidationResult,
} from '../../shared/types.ts';
import { ApiClientError, fetchBackendHealth, requestApi } from '../utils/apiClient.ts';
import { downloadInvoiceCsv } from '../utils/csvExport.ts';
import { formatBytes, formatMoney } from '../utils/formatters.ts';
import { InvoicePreviewPane } from './InvoicePreviewPane.tsx';
import { StatusIndicator } from './StatusIndicator.tsx';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['application/pdf', 'application/x-pdf', 'image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXTS = ['.pdf', '.jpg', '.jpeg', '.png'];

interface ExtractAndReviewViewProps {
  activeRecord: InvoiceRecord | null;
  onRecordCreated: (record: InvoiceRecord) => void;
  onRecordUpdated: (record: InvoiceRecord) => void;
  onClearActiveRecord: () => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function cloneExtraction(data: InvoiceExtraction): InvoiceExtraction {
  return {
    ...data,
    line_items: data.line_items.map((item) => ({ ...item })),
    missing_fields: [...data.missing_fields],
  };
}

export function ExtractAndReviewView({
  activeRecord,
  onRecordCreated,
  onRecordUpdated,
  onClearActiveRecord,
}: ExtractAndReviewViewProps) {
  // Upload / input state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState<string>('');
  const [pastedText, setPastedText] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [backendWarning, setBackendWarning] = useState<string | null>(null);

  // Review / edit state
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<InvoiceExtraction | null>(null);
  const [revalidating, setRevalidating] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [showJsonInspector, setShowJsonInspector] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchBackendHealth()
      .then((health) => {
        if (cancelled) return;
        if (!health.gemini_configured) {
          setBackendWarning(
            'Backend is reachable, but GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.'
          );
        } else {
          setBackendWarning(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Backend extraction service is currently unreachable.';
        setBackendWarning(msg);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const validateAndAttachFile = async (file: File) => {
    setInputError(null);
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    const hasAllowedMime = file.type ? ALLOWED_TYPES.has(file.type.toLowerCase()) : false;

    if (!hasAllowedExt && !hasAllowedMime) {
      setInputError(
        `Unsupported file "${file.name}". Please upload a PDF, JPG, JPEG, or PNG invoice.`
      );
      return;
    }

    if (file.size === 0) {
      setInputError(`File "${file.name}" is empty (0 bytes).`);
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setInputError(
        `File "${file.name}" (${formatBytes(file.size)}) exceeds the 10 MB upload limit.`
      );
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setSelectedFile(file);
      setSelectedFilePreviewUrl(dataUrl);
    } catch {
      setInputError('Could not read the selected file from your device.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void validateAndAttachFile(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setSelectedFilePreviewUrl('');
    setInputError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleExtract = async () => {
    setInputError(null);

    if (!selectedFile && !pastedText.trim()) {
      setInputError('Upload a PDF/image invoice or paste invoice text before extracting.');
      return;
    }

    setExtracting(true);
    let data: ExtractionResponse;
    try {
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile, selectedFile.name);
        data = await requestApi<ExtractionResponse>('/api/extract', {
          method: 'POST',
          body: formData,
        });
      } else {
        data = await requestApi<ExtractionResponse>('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: pastedText,
            filename: 'pasted-invoice.txt',
            sourceType: 'text',
          }),
        });
      }
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Unexpected error while contacting the extraction server.';
      setInputError(message);
      setExtracting(false);
      return;
    }

    setExtracting(false);

    const now = new Date().toISOString();
    const newRecord: InvoiceRecord = {
      id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      created_at: now,
      updated_at: now,
      source_type: data.source_meta.input_type,
      filename: data.source_meta.filename,
      mime_type: data.source_meta.mime_type,
      preview_data_url: selectedFile ? selectedFilePreviewUrl : undefined,
      raw_text: selectedFile ? undefined : pastedText,
      original_extracted: cloneExtraction(data.extracted),
      current_data: cloneExtraction(data.extracted),
      is_edited: false,
      validation: data.validation,
    };

    setIsEditing(false);
    setDraft(null);
    setReviewError(null);
    onRecordCreated(newRecord);
  };

  const enterEditMode = () => {
    if (!activeRecord) return;
    setDraft(cloneExtraction(activeRecord.current_data));
    setIsEditing(true);
    setReviewError(null);
  };

  const cancelEditMode = () => {
    setDraft(null);
    setIsEditing(false);
    setReviewError(null);
  };

  const runServerValidation = async (invoicePayload: InvoiceExtraction): Promise<ValidationResult | null> => {
    setRevalidating(true);
    setReviewError(null);
    try {
      return await requestApi<ValidationResult>(
        '/api/validate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoice: invoicePayload }),
        },
        30_000
      );
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Could not reach the validation service.';
      setReviewError(message);
      return null;
    } finally {
      setRevalidating(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!activeRecord || !draft) return;
    const validation = await runServerValidation(draft);
    if (!validation) return;

    const updated: InvoiceRecord = {
      ...activeRecord,
      updated_at: new Date().toISOString(),
      current_data: cloneExtraction(draft),
      is_edited: true,
      validation,
    };
    setIsEditing(false);
    setDraft(null);
    onRecordUpdated(updated);
  };

  const handleRevalidateCurrent = async () => {
    if (!activeRecord) return;
    const targetData = isEditing && draft ? draft : activeRecord.current_data;
    const validation = await runServerValidation(targetData);
    if (!validation) return;

    const updated: InvoiceRecord = {
      ...activeRecord,
      updated_at: new Date().toISOString(),
      current_data: cloneExtraction(targetData),
      is_edited:
        activeRecord.is_edited ||
        JSON.stringify(targetData) !== JSON.stringify(activeRecord.original_extracted),
      validation,
    };
    onRecordUpdated(updated);
  };

  const handleResetToOriginal = async () => {
    if (!activeRecord) return;
    const original = cloneExtraction(activeRecord.original_extracted);
    const validation = await runServerValidation(original);
    if (!validation) return;

    setIsEditing(false);
    setDraft(null);
    onRecordUpdated({
      ...activeRecord,
      updated_at: new Date().toISOString(),
      current_data: original,
      is_edited: false,
      validation,
    });
  };

  const updateDraftField = <K extends keyof InvoiceExtraction>(
    key: K,
    value: InvoiceExtraction[K]
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const updateDraftNumber = (
    key: 'subtotal' | 'tax_amount' | 'discount' | 'grand_total',
    raw: string
  ) => {
    if (raw.trim() === '') {
      updateDraftField(key, null);
      return;
    }
    const parsed = Number(raw);
    updateDraftField(key, Number.isFinite(parsed) ? parsed : null);
  };

  const updateLineItem = (idx: number, patch: Partial<LineItem>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const items = prev.line_items.map((item, i) => (i === idx ? { ...item, ...patch } : item));
      return { ...prev, line_items: items };
    });
  };

  const addLineItem = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        line_items: [
          ...prev.line_items,
          { description: '', quantity: 1, unit_price: 0, line_total: 0 },
        ],
      };
    });
  };

  const removeLineItem = (idx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        line_items: prev.line_items.filter((_, i) => i !== idx),
      };
    });
  };

  // UPLOAD / TEXT INPUT SCREEN
  if (!activeRecord) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="max-w-2xl">
            <h2 className="text-lg font-semibold text-[#0B1F3A]">
              Upload Invoice or Paste Document Text
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Supports PDF, JPG, JPEG, and PNG documents up to 10 MB, or raw invoice text. Extracted data is validated against rule-based financial checks without altering printed totals.
            </p>
          </div>

          {backendWarning && (
            <div
              role="status"
              className="mt-5 p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-900"
            >
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div className="flex-1">{backendWarning}</div>
            </div>
          )}

          {inputError && (
            <div
              role="alert"
              className="mt-5 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-800"
            >
              <AlertOctagon className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="flex-1">{inputError}</div>
              <button
                type="button"
                onClick={() => setInputError(null)}
                className="text-red-600 hover:text-red-900 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Left: File Upload Dropzone */}
            <div className="flex flex-col">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Document Upload (PDF, JPG, JPEG, PNG)
              </div>

              {!selectedFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex-1 min-h-[280px] border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-300 bg-[#F8FAFC] hover:border-[#132B4F] hover:bg-blue-50/30'
                  }`}
                >
                  <UploadCloud className="w-10 h-10 text-[#132B4F] mb-3" />
                  <p className="text-sm font-semibold text-slate-900">
                    Drag and drop invoice file here
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    or click to browse from your computer (max 10 MB)
                  </p>
                  <span className="mt-4 px-4 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#132B4F]">
                    Browse Files
                  </span>
                </div>
              ) : (
                <div className="flex-1 border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-[#F8FAFC]">
                  <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#132B4F] shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {selectedFile.name}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500 shrink-0 tabular-nums">
                        {formatBytes(selectedFile.size)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 p-3 min-h-[240px] max-h-[340px] overflow-auto flex items-center justify-center">
                    {selectedFile.type === 'application/pdf' ? (
                      <object
                        data={selectedFilePreviewUrl}
                        type="application/pdf"
                        className="w-full h-[260px] rounded border border-slate-200 bg-white"
                        aria-label={`Preview of ${selectedFile.name}`}
                      >
                        <div className="text-xs text-slate-600 p-4 text-center">
                          PDF ready for extraction: {selectedFile.name}
                        </div>
                      </object>
                    ) : (
                      <img
                        src={selectedFilePreviewUrl}
                        alt={`Selected invoice ${selectedFile.name}`}
                        referrerPolicy="no-referrer"
                        className="max-h-[290px] w-auto rounded border border-slate-200 object-contain bg-white"
                      />
                    )}
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void validateAndAttachFile(file);
                }}
              />
            </div>

            {/* Right: Paste Raw Invoice Text */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="invoice-paste-input" className="text-xs font-semibold text-slate-700">
                  Or Paste Unstructured Invoice / Receipt Text
                </label>
                {pastedText && (
                  <button
                    type="button"
                    onClick={() => setPastedText('')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Clear Text
                  </button>
                )}
              </div>
              <textarea
                id="invoice-paste-input"
                value={pastedText}
                onChange={(e) => {
                  setPastedText(e.target.value);
                  if (inputError) setInputError(null);
                }}
                disabled={Boolean(selectedFile)}
                placeholder={
                  selectedFile
                    ? 'Remove the uploaded file to paste text instead.'
                    : 'Paste raw invoice or receipt text here (vendor, invoice #, date, line items, tax, total)...'
                }
                className="flex-1 min-h-[280px] w-full rounded-xl border border-slate-300 bg-white p-4 font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400 resize-y"
              />
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-xs text-slate-500">
              {selectedFile
                ? `Ready to extract uploaded file: ${selectedFile.name}`
                : pastedText.trim()
                ? `Ready to extract ${pastedText.trim().length} characters of pasted text`
                : 'Select a PDF/image file or paste invoice text to begin.'}
            </p>
            <button
              type="button"
              onClick={() => void handleExtract()}
              disabled={extracting || (!selectedFile && !pastedText.trim())}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#132B4F] text-white text-sm font-semibold hover:bg-[#0B1F3A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {extracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Extracting with Gemini AI...</span>
                </>
              ) : (
                <span>Extract Data</span>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // SIDE-BY-SIDE EXTRACTION RESULTS & REVIEW WORKSPACE
  const current = isEditing && draft ? draft : activeRecord.current_data;
  const orig = activeRecord.original_extracted;
  const val = activeRecord.validation;

  const statusBannerStyle =
    val.validation_status === 'valid'
      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
      : val.validation_status === 'mismatch'
      ? 'bg-red-50/70 border-red-200 text-red-950'
      : 'bg-amber-50/70 border-amber-200 text-amber-950';

  const confidencePct =
    current.confidence !== null ? Math.round(current.confidence * 100) : null;

  return (
    <div className="space-y-5">
      {/* Review Workspace Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setDraft(null);
              onClearActiveRecord();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1F3A] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>New Extraction</span>
          </button>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <StatusIndicator status={val.validation_status} />
          {activeRecord.is_edited && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-blue-700 whitespace-nowrap">
                User Edited (Original Preserved)
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJsonInspector((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showJsonInspector ? 'Hide JSON' : 'View JSON'}</span>
          </button>

          {!isEditing ? (
            <button
              type="button"
              onClick={enterEditMode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={cancelEditMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveChanges()}
                disabled={revalidating}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleRevalidateCurrent()}
            disabled={revalidating}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#132B4F] hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${revalidating ? 'animate-spin' : ''}`} />
            <span>Revalidate</span>
          </button>

          {activeRecord.is_edited && !isEditing && (
            <button
              type="button"
              onClick={() => void handleResetToOriginal()}
              disabled={revalidating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Original AI</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => downloadInvoiceCsv(activeRecord)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#132B4F] text-white text-xs font-semibold hover:bg-[#0B1F3A] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {reviewError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0" />
          <span>{reviewError}</span>
        </div>
      )}

      {showJsonInspector && (
        <div className="bg-[#0B1F3A] text-slate-100 rounded-xl p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-blue-200">
              Structured JSON Schema Output ({activeRecord.is_edited ? 'Current Edited Values' : 'Original AI Extraction'})
            </span>
            <span className="text-xs text-slate-400 font-mono">
              Validator: {val.validator_engine}
            </span>
          </div>
          <pre className="font-mono text-xs overflow-auto max-h-72 text-blue-50 leading-relaxed">
            {JSON.stringify(current, null, 2)}
          </pre>
        </div>
      )}

      {/* SIDE-BY-SIDE LAYOUT: LEFT = ORIGINAL PREVIEW, RIGHT = EXTRACTED & EDITABLE REVIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT SIDE (5 columns on XL) */}
        <div className="xl:col-span-5 xl:sticky xl:top-4">
          <InvoicePreviewPane
            filename={activeRecord.filename}
            sourceType={activeRecord.source_type}
            previewDataUrl={activeRecord.preview_data_url}
            rawText={activeRecord.raw_text}
            mimeType={activeRecord.mime_type}
          />
        </div>

        {/* RIGHT SIDE (7 columns on XL) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Validation Report Card */}
          <div className={`border rounded-xl p-5 ${statusBannerStyle}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {val.validation_status === 'valid' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                ) : val.validation_status === 'mismatch' ? (
                  <AlertOctagon className="w-5 h-5 text-[#DC2626] shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
                )}
                <div>
                  <h3 className="text-sm font-semibold">
                    {val.validation_status === 'valid'
                      ? 'All Financial Calculations & Required Fields Validated'
                      : val.validation_status === 'mismatch'
                      ? 'Calculation or Format Mismatches Detected'
                      : 'Warnings or Missing Fields Require Manual Review'}
                  </h3>
                  <p className="text-xs opacity-80 mt-0.5">
                    {val.errors.length} error(s) · {val.warnings.length} warning(s) · Validator: {val.validator_engine}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs font-semibold tabular-nums">
                  Confidence: {confidencePct !== null ? `${confidencePct}%` : 'N/A'}
                </div>
                <div className="text-[11px] opacity-75">
                  Uncalibrated AI indicator (not a probability)
                </div>
              </div>
            </div>

            {val.errors.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-red-200/80 pt-3">
                {val.errors.map((err, i) => (
                  <li key={`${err.code}-${i}`} className="text-xs flex items-start gap-2 text-red-900">
                    <AlertOctagon className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                    <span>{err.message}</span>
                  </li>
                ))}
              </ul>
            )}

            {val.warnings.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-amber-200/70 pt-3">
                {val.warnings.map((warn, i) => (
                  <li key={`${warn.code}-${i}`} className="text-xs flex items-start gap-2 text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                    <span>{warn.message}</span>
                  </li>
                ))}
              </ul>
            )}

            {val.fields_requiring_review.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-200/60 text-xs">
                <span className="font-semibold">Fields flagged for review: </span>
                <span className="font-mono">{val.fields_requiring_review.join(', ')}</span>
              </div>
            )}
          </div>

          {/* Vendor & Invoice Header Details */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0B1F3A] mb-4">
              Vendor & Invoice Metadata
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Vendor Name */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Vendor Name
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={current.vendor_name ?? ''}
                    onChange={(e) => updateDraftField('vendor_name', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm font-semibold text-slate-900">
                    {current.vendor_name ?? <span className="text-amber-700 font-normal">null (missing)</span>}
                  </div>
                )}
                {activeRecord.is_edited && orig.vendor_name !== current.vendor_name && (
                  <div className="text-[11px] text-slate-500 mt-1">
                    Original AI: {orig.vendor_name ?? 'null'}
                  </div>
                )}
              </div>

              {/* Invoice Number */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Invoice Number
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={current.invoice_number ?? ''}
                    onChange={(e) => updateDraftField('invoice_number', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm font-mono font-semibold text-slate-900">
                    {current.invoice_number ?? <span className="text-amber-700 font-sans font-normal">null (missing)</span>}
                  </div>
                )}
                {activeRecord.is_edited && orig.invoice_number !== current.invoice_number && (
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    Original AI: {orig.invoice_number ?? 'null'}
                  </div>
                )}
              </div>

              {/* Vendor Address */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Vendor Address
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={current.vendor_address ?? ''}
                    onChange={(e) => updateDraftField('vendor_address', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm text-slate-800">
                    {current.vendor_address ?? <span className="text-slate-400">null</span>}
                  </div>
                )}
                {activeRecord.is_edited && orig.vendor_address !== current.vendor_address && (
                  <div className="text-[11px] text-slate-500 mt-1">
                    Original AI: {orig.vendor_address ?? 'null'}
                  </div>
                )}
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Invoice Date (YYYY-MM-DD)
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    placeholder="YYYY-MM-DD"
                    value={current.invoice_date ?? ''}
                    onChange={(e) => updateDraftField('invoice_date', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm font-mono text-slate-900 tabular-nums">
                    {current.invoice_date ?? <span className="text-amber-700 font-sans">null (missing)</span>}
                  </div>
                )}
                {activeRecord.is_edited && orig.invoice_date !== current.invoice_date && (
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    Original AI: {orig.invoice_date ?? 'null'}
                  </div>
                )}
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Due Date (YYYY-MM-DD)
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    placeholder="YYYY-MM-DD"
                    value={current.due_date ?? ''}
                    onChange={(e) => updateDraftField('due_date', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm font-mono text-slate-900 tabular-nums">
                    {current.due_date ?? <span className="text-slate-400 font-sans">null</span>}
                  </div>
                )}
              </div>

              {/* Currency */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Currency (ISO Code)
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={current.currency ?? ''}
                    onChange={(e) => updateDraftField('currency', e.target.value ? e.target.value.toUpperCase() : null)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm font-mono text-slate-900">
                    {current.currency ?? <span className="text-amber-700 font-sans">null</span>}
                  </div>
                )}
              </div>

              {/* Payment Terms */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Payment Terms
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={current.payment_terms ?? ''}
                    onChange={(e) => updateDraftField('payment_terms', e.target.value || null)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                ) : (
                  <div className="text-sm text-slate-900">
                    {current.payment_terms ?? <span className="text-slate-400">null</span>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0B1F3A]">
                  Line Items ({current.line_items.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Verifies Quantity × Unit Price against Printed Line Total
                </p>
              </div>
              {isEditing && (
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#132B4F] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Extracted Total</th>
                    <th className="py-2.5 px-4 text-right">Calculated</th>
                    {isEditing && <th className="py-2.5 px-3 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {current.line_items.length === 0 ? (
                    <tr>
                      <td colSpan={isEditing ? 6 : 5} className="py-6 px-4 text-center text-slate-500">
                        No line items extracted.
                      </td>
                    </tr>
                  ) : (
                    current.line_items.map((item, idx) => {
                      const calcTotal =
                        item.quantity !== null && item.unit_price !== null
                          ? Math.round(item.quantity * item.unit_price * 100) / 100
                          : null;
                      const mismatch =
                        calcTotal !== null &&
                        item.line_total !== null &&
                        Math.abs(calcTotal - item.line_total) > 0.02;

                      return (
                        <tr key={idx} className={mismatch ? 'bg-red-50/60' : ''}>
                          <td className="py-2.5 px-4">
                            {isEditing ? (
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                                className="w-full min-w-[160px] px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                              />
                            ) : (
                              <span className="font-medium text-slate-900">{item.description}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                step="any"
                                value={item.quantity ?? ''}
                                onChange={(e) =>
                                  updateLineItem(idx, {
                                    quantity: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="w-20 px-2 py-1.5 border border-slate-300 rounded text-xs text-right font-mono"
                              />
                            ) : (
                              item.quantity ?? '—'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                step="any"
                                value={item.unit_price ?? ''}
                                onChange={(e) =>
                                  updateLineItem(idx, {
                                    unit_price: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="w-24 px-2 py-1.5 border border-slate-300 rounded text-xs text-right font-mono"
                              />
                            ) : (
                              formatMoney(item.unit_price, current.currency)
                            )}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${mismatch ? 'text-[#DC2626]' : 'text-slate-900'}`}>
                            {isEditing ? (
                              <input
                                type="number"
                                step="any"
                                value={item.line_total ?? ''}
                                onChange={(e) =>
                                  updateLineItem(idx, {
                                    line_total: e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="w-24 px-2 py-1.5 border border-slate-300 rounded text-xs text-right font-mono"
                              />
                            ) : (
                              formatMoney(item.line_total, current.currency)
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatMoney(calcTotal, current.currency)}
                            {mismatch && (
                              <div className="text-[11px] font-sans text-[#DC2626]">
                                Mismatch
                              </div>
                            )}
                          </td>
                          {isEditing && (
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => removeLineItem(idx)}
                                className="p-1 text-red-600 hover:text-red-800 cursor-pointer"
                                aria-label={`Remove line item ${idx + 1}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Totals: Extracted vs Calculated */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0B1F3A] mb-4">
              Financial Summary (Extracted vs. Calculated)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Extracted Subtotal
                </label>
                {isEditing ? (
                  <input
                    type="number"
                    step="any"
                    value={current.subtotal ?? ''}
                    onChange={(e) => updateDraftNumber('subtotal', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                ) : (
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(current.subtotal, current.currency)}
                  </div>
                )}
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  Calculated line-item sum: {formatMoney(val.calculated.line_items_sum, current.currency)}
                </div>
                {activeRecord.is_edited && orig.subtotal !== current.subtotal && (
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    Original AI: {formatMoney(orig.subtotal, orig.currency)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Tax Amount
                </label>
                {isEditing ? (
                  <input
                    type="number"
                    step="any"
                    value={current.tax_amount ?? ''}
                    onChange={(e) => updateDraftNumber('tax_amount', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                ) : (
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(current.tax_amount, current.currency)}
                  </div>
                )}
                {activeRecord.is_edited && orig.tax_amount !== current.tax_amount && (
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    Original AI: {formatMoney(orig.tax_amount, orig.currency)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Discount
                </label>
                {isEditing ? (
                  <input
                    type="number"
                    step="any"
                    value={current.discount ?? ''}
                    onChange={(e) => updateDraftNumber('discount', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                ) : (
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(current.discount, current.currency)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Extracted Grand Total
                </label>
                {isEditing ? (
                  <input
                    type="number"
                    step="any"
                    value={current.grand_total ?? ''}
                    onChange={(e) => updateDraftNumber('grand_total', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-300 rounded-lg"
                  />
                ) : (
                  <div className="text-base font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {formatMoney(current.grand_total, current.currency)}
                  </div>
                )}
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  Calculated (Subtotal + Tax - Discount): {formatMoney(val.calculated.expected_grand_total, current.currency)}
                </div>
                {activeRecord.is_edited && orig.grand_total !== current.grand_total && (
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    Original AI: {formatMoney(orig.grand_total, orig.currency)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
