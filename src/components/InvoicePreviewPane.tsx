import { useState } from 'react';
import { FileText, Maximize2, Minimize2 } from 'lucide-react';

interface InvoicePreviewPaneProps {
  filename: string;
  sourceType: 'pdf' | 'image' | 'text' | 'sample';
  previewDataUrl?: string;
  rawText?: string;
  mimeType?: string | null;
}

export function InvoicePreviewPane({
  filename,
  sourceType,
  previewDataUrl,
  rawText,
  mimeType,
}: InvoicePreviewPaneProps) {
  const [zoomed, setZoomed] = useState(false);

  const isPdf = sourceType === 'pdf' || mimeType === 'application/pdf';
  const isImage = sourceType === 'image' || (mimeType?.startsWith('image/') ?? false);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-[#132B4F] shrink-0" />
          <span className="text-xs font-medium text-slate-800 truncate">{filename}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs text-slate-500 uppercase shrink-0">{sourceType}</span>
        </div>
        {isImage && previewDataUrl && (
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#132B4F] hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {zoomed ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{zoomed ? 'Fit Width' : 'Inspect 100%'}</span>
          </button>
        )}
      </div>

      {sourceType === 'sample' && (
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 text-xs font-medium text-[#132B4F]">
          TEST DATA — Synthetic Sample Invoice for Extraction & Validation Testing
        </div>
      )}

      <div className="flex-1 bg-[#F8FAFC] p-4 overflow-auto min-h-[420px] max-h-[760px]">
        {isPdf && previewDataUrl ? (
          <div className="w-full h-[640px] bg-white border border-slate-200 rounded-lg overflow-hidden">
            <object
              data={previewDataUrl}
              type="application/pdf"
              className="w-full h-full"
              aria-label={`PDF preview of ${filename}`}
            >
              <div className="p-6 text-center text-sm text-slate-600 space-y-2">
                <p>Inline PDF preview is unavailable in this browser frame.</p>
                <a
                  href={previewDataUrl}
                  download={filename}
                  className="inline-block text-blue-700 font-medium underline"
                >
                  Download {filename}
                </a>
              </div>
            </object>
          </div>
        ) : isImage && previewDataUrl ? (
          <div className="flex items-start justify-center">
            <img
              src={previewDataUrl}
              alt={`Uploaded invoice preview: ${filename}`}
              referrerPolicy="no-referrer"
              className={`rounded-lg border border-slate-200 bg-white ${
                zoomed ? 'max-w-none w-auto' : 'max-w-full h-auto object-contain'
              }`}
            />
          </div>
        ) : rawText ? (
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
            <pre className="font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
              {rawText}
            </pre>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 text-slate-500">
            <FileText className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">Original binary preview unavailable</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              For privacy and storage efficiency, large uploaded files from earlier sessions are not persisted after extraction.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
