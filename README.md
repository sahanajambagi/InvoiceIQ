# InvoiceIQ — Smart Invoice & Receipt Data Extraction

**InvoiceIQ** is an AI-powered invoice and receipt data extraction system that converts unstructured invoices (PDFs, JPG/JPEG/PNG images, and pasted raw text) into structured JSON, validates financial calculations using a strict rule-based engine, flags missing fields and arithmetic mismatches without silent auto-correction, and enables side-by-side manual editing and CSV export.

## Project Objective

Automate financial document ingestion while preserving audit accuracy:
- Extract vendor metadata, invoice dates, line items, taxes, discounts, and totals into a fixed JSON schema via the Google Gemini API.
- Enforce strict schema and rule-based financial checks (with a standalone Python FastAPI + Pydantic validation service).
- Provide a human-in-the-loop side-by-side review workspace where users inspect the original document, correct fields, revalidate immediately, and export CSV reports.
- Measure real field-level extraction accuracy against 15 ground-truthed sample invoices.

## Key Features

- **Real-Data Dashboard**: Live metrics for processed invoices, validated documents, arithmetic mismatches, and invoices needing manual review.
- **Multimodal Upload & Paste**: Drag-and-drop file upload for `.pdf`, `.jpg`, `.jpeg`, and `.png` (up to 10 MB) plus raw text input with client and server validation.
- **Structured AI Extraction**: Server-side `@google/genai` extraction enforcing a fixed JSON schema, representing absent fields as `null`, and preserving printed numbers verbatim.
- **Rule-Based Financial Validation**:
  - Line item check (`quantity × unit_price == line_total`)
  - Subtotal check (`sum(line_items) == subtotal`)
  - Grand total check (`subtotal + tax - discount == grand_total`)
  - Missing critical fields & ISO `YYYY-MM-DD` date validation
  - Uncalibrated AI confidence display and manual review flagging
- **Side-by-Side Review & Editing**: Original document preview on the left; editable fields, original-vs-edited audit preservation, instant revalidation, and RFC-4180 CSV export on the right.
- **15 Realistic Sample Invoices (`TEST DATA`)**: Covers INR, USD, EUR, GBP, and AED across valid invoices, grand total mismatches, subtotal mismatches, line-item math errors, and missing fields.
- **Accuracy & Evaluation Benchmark**: Runs live Gemini extraction across the 15 ground-truthed samples and calculates real per-field and overall field-level accuracy.

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Application Server**: Node.js + Express (`server.ts`)
- **AI Extraction**: Google Gemini API (`@google/genai` SDK, server-side only)
- **Schema & Validation Service**: Python 3.11 + FastAPI + Pydantic v2 (`python_validator/`) with Node.js rule-engine parity fallback (`server/validator.ts`)

## Installation & Setup

### 1. Install Node.js Dependencies

```bash
npm install
```

### 2. Configure the Gemini API Key

Set `GEMINI_API_KEY` in your environment (or in AI Studio under **Settings > Secrets**). Never place API keys in client-side code.

```bash
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="your_actual_key"
```

### 3. Run the Application

Development mode (Express API + Vite middleware on port 3000):
```bash
npm run dev
```

Production build & start:
```bash
npm run build
npm start
```

### 4. Run the Standalone Python FastAPI + Pydantic Validation Service (Optional / Local)

If running in an environment with Python pip packages available:

```bash
cd python_validator
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

Then set `PYTHON_VALIDATOR_URL="http://127.0.0.1:8000"` in your environment before starting the Node.js server. When active, `/api/extract` and `/api/validate` automatically route schema and rule validation through the Python FastAPI + Pydantic microservice.

## Sample Testing Instructions

1. Open **Sample Invoices** in the sidebar to inspect all 15 synthetic `TEST DATA` invoices.
2. Click **Test Extract** on any sample (for example, `sample-03` for a grand total mismatch or `sample-04` for a subtotal mismatch) to inspect side-by-side extraction, validation errors, editing, revalidation, and CSV export.
3. Open **Accuracy & Evaluation** and click **Run Full 15-Invoice Evaluation** to measure real field-level extraction accuracy against the sample ground truth.
