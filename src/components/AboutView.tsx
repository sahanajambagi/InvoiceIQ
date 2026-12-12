import { useEffect, useState } from 'react';
import { CheckCircle2, FileCode2, ShieldCheck } from 'lucide-react';

interface RuntimeHealth {
  gemini_configured: boolean;
  model: string;
  validator_mode: 'pydantic-fastapi' | 'node-rule-engine';
}

export function AboutView() {
  const [health, setHealth] = useState<RuntimeHealth | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHealth(data as RuntimeHealth);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-semibold text-[#0B1F3A]">
          About InvoiceIQ — Academic Engineering Project
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          InvoiceIQ is a full-stack AI-powered invoice and receipt data extraction system designed to convert unstructured financial documents (PDFs, JPG/PNG images, and pasted text) into a strict, fixed JSON schema, validate financial arithmetic using a dedicated rule-based layer, surface discrepancies without silent auto-correction, and support human-in-the-loop review and CSV export.
        </p>
        {health && (
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className={`w-4 h-4 ${health.gemini_configured ? 'text-[#16A34A]' : 'text-amber-600'}`} />
              <span>Gemini Server Integration: {health.gemini_configured ? 'Configured' : 'API Key Pending'}</span>
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>Active Validator Mode: <strong className="font-mono text-[#0B1F3A]">{health.validator_mode}</strong></span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0B1F3A]">
            <FileCode2 className="w-5 h-5" />
            <h3 className="text-sm font-semibold">Rule-Based Validation Checks</h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
            <li><strong>A. Line Item Verification:</strong> Compares <code className="font-mono">quantity × unit_price</code> against extracted <code className="font-mono">line_total</code> with rounding tolerance.</li>
            <li><strong>B. Subtotal Verification:</strong> Sums all extracted line totals and checks against the printed subtotal.</li>
            <li><strong>C. Grand Total Verification:</strong> Checks <code className="font-mono">subtotal + tax_amount - discount</code> against printed grand total.</li>
            <li><strong>D. Missing Critical Fields:</strong> Flags absent vendor name, invoice number, invoice date, currency, or totals.</li>
            <li><strong>E. Date Format Validation:</strong> Verifies strict calendar validity in <code className="font-mono">YYYY-MM-DD</code> format and due-date ordering.</li>
            <li><strong>F. Confidence Review:</strong> Displays uncalibrated AI confidence estimates and flags low-confidence extractions for manual review.</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0B1F3A]">
            <ShieldCheck className="w-5 h-5" />
            <h3 className="text-sm font-semibold">Security & Architecture</h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
            <li><strong>Server-Side Gemini Calls:</strong> All <code className="font-mono">@google/genai</code> requests execute inside the Express backend; API keys never reach browser bundles.</li>
            <li><strong>Zero Persistent File Storage:</strong> Uploaded PDFs and images are processed in memory and never written to server disks.</li>
            <li><strong>Preserved Audit Trail:</strong> Both the original AI extraction and user-edited values are preserved independently during review.</li>
            <li><strong>Pydantic + FastAPI Service:</strong> Included in <code className="font-mono">python_validator/</code> as a standalone Python validation microservice.</li>
          </ul>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1F3A]">
          Running the Standalone Python FastAPI + Pydantic Validation Service
        </h3>
        <p className="text-xs text-slate-600">
          When running in a Python-enabled environment, start the FastAPI + Pydantic service and point <code className="font-mono">PYTHON_VALIDATOR_URL</code> to it:
        </p>
        <pre className="bg-[#0B1F3A] text-blue-50 rounded-lg p-4 font-mono text-xs overflow-x-auto leading-relaxed">
{`cd python_validator
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000

# Then set in environment before starting Node server:
PYTHON_VALIDATOR_URL="http://127.0.0.1:8000"`}
        </pre>
      </div>
    </div>
  );
}
