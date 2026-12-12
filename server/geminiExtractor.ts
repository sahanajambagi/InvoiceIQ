import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { GenerateContentResponse, Schema } from '@google/genai';
import type { InvoiceExtraction } from '../shared/types.ts';
import { normalizeExtractionShape } from './validator.ts';

export const EXTRACTION_MODEL = 'gemini-3.8-flash';

export class ExtractionError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'EXTRACTION_FAILED') {
    super(message);
    this.name = 'ExtractionError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const INVOICE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    vendor_name: { type: Type.STRING, nullable: true, description: 'Legal or trading name of the vendor/merchant.' },
    vendor_address: { type: Type.STRING, nullable: true, description: 'Full vendor street/city/postal address if printed, otherwise null.' },
    invoice_number: { type: Type.STRING, nullable: true, description: 'Invoice, bill, receipt, or statement number if printed, otherwise null.' },
    invoice_date: { type: Type.STRING, nullable: true, description: 'Invoice/bill date formatted as YYYY-MM-DD if printed, otherwise null.' },
    due_date: { type: Type.STRING, nullable: true, description: 'Payment due date formatted as YYYY-MM-DD if printed, otherwise null.' },
    currency: { type: Type.STRING, nullable: true, description: '3-letter ISO currency code such as INR, USD, EUR, GBP, AED, or null if unknown.' },
    line_items: {
      type: Type.ARRAY,
      description: 'Individual line items printed on the invoice or receipt.',
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING, description: 'Item or service description.' },
          quantity: { type: Type.NUMBER, nullable: true, description: 'Quantity billed, or null if not printed.' },
          unit_price: { type: Type.NUMBER, nullable: true, description: 'Unit price per item, or null if not printed.' },
          line_total: { type: Type.NUMBER, nullable: true, description: 'Printed line total amount exactly as shown on the invoice.' },
        },
        required: ['description', 'quantity', 'unit_price', 'line_total'],
      },
    },
    subtotal: { type: Type.NUMBER, nullable: true, description: 'Printed subtotal before tax/discount, or null if absent.' },
    tax_amount: { type: Type.NUMBER, nullable: true, description: 'Total tax/GST/VAT amount printed on the document, or null if absent.' },
    discount: { type: Type.NUMBER, nullable: true, description: 'Discount or promotional credit as a positive number if printed, otherwise null.' },
    grand_total: { type: Type.NUMBER, nullable: true, description: 'Printed final grand total / amount due, or null if absent.' },
    payment_terms: { type: Type.STRING, nullable: true, description: 'Payment terms such as Net 30 if printed, otherwise null.' },
    missing_fields: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'List of field names from the schema that are absent or illegible in the source document.',
    },
    confidence: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Model extraction confidence indicator between 0.0 and 1.0.',
    },
  },
  required: [
    'vendor_name',
    'vendor_address',
    'invoice_number',
    'invoice_date',
    'due_date',
    'currency',
    'line_items',
    'subtotal',
    'tax_amount',
    'discount',
    'grand_total',
    'payment_terms',
    'missing_fields',
    'confidence',
  ],
};

const SYSTEM_INSTRUCTION = `You are InvoiceIQ, a strict financial document extraction engine.
Your job is to extract structured JSON from unstructured invoices and receipts (PDFs, images, or raw text).

CRITICAL RULES:
1. NEVER invent, guess, or hallucinate missing invoice information. If a field is not clearly present in the document, return null.
2. NEVER silently fix or recalculate arithmetic! Extract the EXACT numbers printed on the document for quantity, unit_price, line_total, subtotal, tax_amount, discount, and grand_total — even if they do not add up mathematically. Our downstream rule-based validator detects arithmetic mismatches.
3. For discount, extract the magnitude as a positive number (e.g. "-150.00" -> 150.00). If multiple tax lines appear (e.g. CGST + SGST), sum them into tax_amount only if both are clearly tax components; otherwise extract the printed total tax.
4. Format valid calendar dates as YYYY-MM-DD. If a printed date is malformed or impossible (e.g. 2026-02-30), preserve the printed string so the validator catches it.
5. Normalize currency symbols to 3-letter ISO codes where unambiguous (₹ or Rs. -> INR, $ -> USD unless another dollar currency is stated, € -> EUR, £ -> GBP, AED -> AED). If unknown, return null.
6. Populate missing_fields with the snake_case names of standard fields that were null/absent (e.g., "vendor_address", "due_date", "payment_terms").
7. If the document is completely unreadable, blank, or clearly not an invoice/receipt, return all primary fields as null, empty line_items, and confidence <= 0.2.
8. Return valid JSON matching the requested schema.`;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.InvoiceIQ?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ExtractionError(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
      424,
      'MISSING_API_KEY'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiApiError(err: unknown): ExtractionError {
  if (err instanceof ExtractionError) return err;
  const message = err instanceof Error ? err.message : String(err);

  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return new ExtractionError(
      'Gemini API authentication failed. Verify your GEMINI_API_KEY in Settings > Secrets.',
      401,
      'INVALID_API_KEY'
    );
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return new ExtractionError(
      'Gemini API rate limit or quota exceeded. Wait a moment and try again.',
      429,
      'RATE_LIMITED'
    );
  }
  if (
    message.includes('INVALID_ARGUMENT') ||
    message.includes('Unable to process') ||
    message.includes('no pages') ||
    message.includes('Unsupported MIME') ||
    message.includes('password') ||
    message.includes('corrupt')
  ) {
    return new ExtractionError(
      'The uploaded PDF or image could not be read by the AI extractor. Ensure the file is a valid, unencrypted PDF or image.',
      422,
      'UNREADABLE_INVOICE'
    );
  }
  if (message.includes('NOT_FOUND') || message.includes('404')) {
    return new ExtractionError(
      `Configured extraction model (${EXTRACTION_MODEL}) was not found or is unavailable.`,
      424,
      'MODEL_NOT_FOUND'
    );
  }
  return new ExtractionError(
    `AI extraction failed: ${message}`,
    424,
    'UPSTREAM_GEMINI_ERROR'
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: string | { parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> },
  retries = 2
): Promise<GenerateContentResponse> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await ai.models.generateContent({
        model: EXTRACTION_MODEL,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: INVOICE_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === retries) {
        throw mapGeminiApiError(err);
      }
      await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw mapGeminiApiError(lastErr);
}

function parseGeminiJson(rawText: string | undefined): InvoiceExtraction {
  if (!rawText || !rawText.trim()) {
    throw new ExtractionError(
      'The AI extractor returned an empty response. Please verify the document is legible and try again.',
      422,
      'EMPTY_AI_RESPONSE'
    );
  }

  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new ExtractionError(
      'The AI extractor returned malformed JSON that could not be parsed.',
      422,
      'MALFORMED_JSON_RESPONSE'
    );
  }

  const normalized = normalizeExtractionShape(parsed);

  const hasAnyContent =
    normalized.vendor_name !== null ||
    normalized.invoice_number !== null ||
    normalized.grand_total !== null ||
    normalized.line_items.length > 0;

  if (!hasAnyContent) {
    throw new ExtractionError(
      'No readable invoice or receipt data could be extracted from the provided input.',
      422,
      'UNREADABLE_INVOICE'
    );
  }

  return normalized;
}

/**
 * Extracts structured invoice JSON from a base64-encoded PDF or image file.
 */
export async function extractInvoiceFromFile(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<InvoiceExtraction> {
  const ai = createGeminiClient();
  const base64Data = buffer.toString('base64');

  const response = await generateWithRetry(ai, {
    parts: [
      {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      },
      {
        text: `Extract all invoice or receipt fields from the attached file ("${filename}") into the fixed JSON schema. Preserve printed numbers verbatim without correcting arithmetic errors.`,
      },
    ],
  });

  return parseGeminiJson(response.text);
}

/**
 * Extracts structured invoice JSON from raw pasted invoice text.
 */
export async function extractInvoiceFromText(rawText: string): Promise<InvoiceExtraction> {
  const trimmed = rawText.trim();
  if (trimmed.length < 15) {
    throw new ExtractionError(
      'Pasted invoice text is too short to contain valid invoice details.',
      400,
      'INPUT_TOO_SHORT'
    );
  }

  const ai = createGeminiClient();
  const response = await generateWithRetry(
    ai,
    `Extract all invoice or receipt fields from the following text into the fixed JSON schema. Preserve printed numbers verbatim without correcting arithmetic errors.\n\n---\n${trimmed}\n---`
  );

  return parseGeminiJson(response.text);
}
