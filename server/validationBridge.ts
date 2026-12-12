import type { InvoiceExtraction, ValidationResult } from '../shared/types.ts';
import { normalizeExtractionShape, validateInvoiceRuleBased } from './validator.ts';

function getSafePythonValidatorUrl(): string | null {
  const raw = process.env.PYTHON_VALIDATOR_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Validates an InvoiceExtraction payload.
 * Uses the Python FastAPI + Pydantic service when PYTHON_VALIDATOR_URL is configured
 * and reachable; otherwise runs the TypeScript rule-based validator.
 */
export async function validateInvoice(
  payload: InvoiceExtraction
): Promise<ValidationResult> {
  const normalized = normalizeExtractionShape(payload);
  const pythonOrigin = getSafePythonValidatorUrl();

  if (pythonOrigin) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${pythonOrigin}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const result = (await res.json()) as Partial<ValidationResult>;
        if (result && typeof result.validation_status === 'string' && result.calculated) {
          return result as ValidationResult;
        }
      }
    } catch {
      // Python microservice not running; fall back cleanly to local rule engine
    }
  }

  return validateInvoiceRuleBased(normalized, 'node-rule-engine');
}

export async function checkPythonValidatorHealth(): Promise<boolean> {
  const pythonOrigin = getSafePythonValidatorUrl();
  if (!pythonOrigin) return false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${pythonOrigin}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { engine?: string } | null;
    return data?.engine === 'pydantic-fastapi';
  } catch {
    return false;
  }
}
