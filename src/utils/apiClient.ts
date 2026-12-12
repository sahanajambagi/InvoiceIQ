/**
 * Shared frontend API client with explicit timeout, safe JSON parsing,
 * and accurate differentiation between connectivity errors and HTTP/server errors.
 */

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 0, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiHealthStatus {
  status: string;
  gemini_configured: boolean;
  model: string;
  validator_mode: 'pydantic-fastapi' | 'node-rule-engine';
}

export async function requestApi<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 120_000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError(
        'The extraction request timed out. Try a smaller file or verify the server is responsive.',
        408,
        'REQUEST_TIMEOUT'
      );
    }
    throw new ApiClientError(
      'Unable to reach the backend extraction server. Verify the server is running and check your network connection.',
      0,
      'BACKEND_UNREACHABLE'
    );
  }

  window.clearTimeout(timer);

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    throw new ApiClientError(
      `Failed to read response from the extraction server (HTTP ${response.status}).`,
      response.status,
      'READ_RESPONSE_FAILED'
    );
  }

  let parsed: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const serverMsg =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : null;
    const serverCode =
      parsed && typeof parsed.code === 'string' ? parsed.code : `HTTP_${response.status}`;

    if (serverMsg) {
      throw new ApiClientError(serverMsg, response.status, serverCode);
    }

    throw new ApiClientError(
      `Extraction server returned an unexpected error (HTTP ${response.status}).`,
      response.status,
      serverCode
    );
  }

  if (!parsed) {
    const looksLikeHtml = rawText.trim().startsWith('<');
    throw new ApiClientError(
      looksLikeHtml
        ? 'The backend returned an HTML page instead of JSON (server may still be starting or restarting). Please wait a moment and try again.'
        : 'The extraction server returned an empty or non-JSON response.',
      response.status,
      'INVALID_SERVER_RESPONSE'
    );
  }

  return parsed as unknown as T;
}

export async function fetchBackendHealth(): Promise<ApiHealthStatus> {
  return requestApi<ApiHealthStatus>('/api/health', { method: 'GET' }, 8000);
}
