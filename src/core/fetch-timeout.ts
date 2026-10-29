/**
 * fetchWithTimeout — fetch() with an AbortController-based request timeout.
 *
 * Added 2026-09-28 (audit H-1): previously none of the outbound HTTP calls
 * (SP-API, Ads API, LWA token) had any timeout, so a stalled TCP connection
 * could hang a request forever and block the MCP worker.
 *
 * Default: 30s (SP-API / Ads API). LWA token endpoint uses 15s.
 * A timeout aborts the request; callers' existing retry/backoff logic treats
 * it like any other network error and retries.
 */
export const SP_API_REQUEST_TIMEOUT_MS = 30_000;
export const ADS_REQUEST_TIMEOUT_MS = 30_000;
export const LWA_REQUEST_TIMEOUT_MS = 15_000;

export async function fetchWithTimeout(
  url: string | URL,
  init: RequestInit = {},
  timeoutMs: number = SP_API_REQUEST_TIMEOUT_MS
): Promise<Response> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('Request timeout must be a positive finite number of milliseconds');
  }
  const controller = new AbortController();
  // Preserve caller cancellation. Replacing init.signal would otherwise
  // allow requests to continue after the MCP caller has disconnected.
  const signal = init.signal
    ? AbortSignal.any([init.signal, controller.signal])
    : controller.signal;
  const timer = setTimeout(() => {
    // Never put the request URL into an error: URLs may contain query tokens,
    // and callers can persist network errors in idempotency/audit state.
    controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
  }, timeoutMs);
  // Don't let a stuck timer hold the process open on its own.
  const maybeUnref = timer as unknown as { unref?: () => void };
  if (typeof maybeUnref.unref === 'function') maybeUnref.unref();
  try {
    return await fetch(url, { ...init, signal });
  } finally {
    clearTimeout(timer);
  }
}
