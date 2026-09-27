import { redact } from '../core/redaction.js';
import { AmazonHttpError } from '../core/amazon-client.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

/**
 * Success envelope for tool results. Backward compatible: shape is
 * `{ content: [{ type: 'text', text }], structuredContent }` — additive
 * changes only (see toolError for failures).
 */
export function toolResult(value: unknown) {
  const safeValue = redact(value);
  // MCP requires structuredContent to be an object (record), never a bare
  // array or primitive — some clients (e.g. ChatGPT) reject the whole tool
  // result otherwise. Wrap non-object payloads so the shape is always valid.
  const structured =
    Array.isArray(safeValue)
      ? { items: safeValue }
      : safeValue && typeof safeValue === 'object'
        ? safeValue as Record<string, unknown>
        : { value: safeValue };

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(safeValue, null, 2) }],
    structuredContent: structured
  };
}

/**
 * Error class used to pick an actionable hint for a failed tool call.
 * New classes may be added over time; never renumber/reuse values.
 */
export type ToolErrorClass =
  | 'throttling'
  | 'auth'
  | 'unknown_seller'
  | 'validation'
  | 'transient'
  | 'unknown';

export interface ClassifiedToolError {
  errorClass: ToolErrorClass;
  /** Short actionable next step for the AI client. Never empty. */
  hint: string;
}

const HINTS: Record<ToolErrorClass, string> = {
  throttling:
    'Amazon throttled the request. Wait and retry with exponential backoff; do not retry immediately in a tight loop.',
  auth:
    'Seller authorization failed. Ask the user to re-authorize their seller account (OAuth reconnect); do not retry with the same credentials.',
  unknown_seller:
    'Unknown sellerId. Call list_connected_sellers to get valid IDs.',
  validation:
    'Check the tool description for required parameter formats.',
  transient:
    'Transient Amazon-side error. Retry once after a short wait; escalate to the user if it persists.',
  unknown:
    'Ask the user; do not retry blindly.'
};

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function errorStatusOf(error: unknown): number | undefined {
  if (error instanceof AmazonHttpError) return error.status;
  if (error && typeof error === 'object') {
    for (const key of ['status', 'statusCode'] as const) {
      const value = (error as Record<string, unknown>)[key];
      if (typeof value === 'number') return value;
    }
  }
  return undefined;
}

const THROTTLING_RE = /throttl|quota|rate[- ]?limit|too many requests|request quota exceeded/i;
const AUTH_RE = /unauthori[sz]ed|forbidden|invalid[- ]?token|token (has |is )?(expired|invalid)|refresh[- ]?token|LWA token request failed|access denied|no authenticated/i;
const UNKNOWN_SELLER_RE = /unknown sellerid/i;
const VALIDATION_RE = /input validation error|invalid (arguments?|parameters?|input|request)|validation (error|failed)|must (be|contain|match)|required( field| parameter)?/i;
const TRANSIENT_RE = /ECONNRESET|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|socket hang ?up|network (error|failure|issue)|fetch failed|service unavailable|bad gateway|gateway timeout|temporarily unavailable/i;

/**
 * Classify a tool-call failure into an error class and pick the
 * actionable hint. Pure function — safe to unit test in isolation.
 */
export function classifyToolError(error: unknown): ClassifiedToolError {
  const message = errorMessageOf(error);
  const name = error instanceof Error ? error.name : '';
  const status = errorStatusOf(error);
  const constructorName =
    error && typeof error === 'object'
      ? (error as object).constructor?.name ?? ''
      : '';

  if (status === 429 || THROTTLING_RE.test(message)) {
    return { errorClass: 'throttling', hint: HINTS.throttling };
  }
  if (
    status === 401 ||
    status === 403 ||
    AUTH_RE.test(message)
  ) {
    return { errorClass: 'auth', hint: HINTS.auth };
  }
  if (
    UNKNOWN_SELLER_RE.test(message) ||
    /SellerConnection|UnknownSeller/i.test(constructorName)
  ) {
    return { errorClass: 'unknown_seller', hint: HINTS.unknown_seller };
  }
  if (
    status === 400 ||
    status === 422 ||
    name === 'ZodError' ||
    /ZodError|MarketplaceScopeError|ValidationError/i.test(constructorName) ||
    VALIDATION_RE.test(message)
  ) {
    return { errorClass: 'validation', hint: HINTS.validation };
  }
  if (
    (status !== undefined && status >= 500 && status < 600) ||
    TRANSIENT_RE.test(message)
  ) {
    return { errorClass: 'transient', hint: HINTS.transient };
  }
  return { errorClass: 'unknown', hint: HINTS.unknown };
}

/**
 * Build the MCP error result for a failed tool call. Additive to the
 * existing success envelope: `{ content, structuredContent }` plus
 * `isError: true` and a `hint` in both the text and structured content.
 * The original error message is preserved verbatim (never replaced).
 */
export function toolError(error: unknown): CallToolResult {
  const { errorClass, hint } = classifyToolError(error);
  const message = errorMessageOf(error);
  return {
    isError: true,
    content: [
      { type: 'text' as const, text: `${message}\n\nHint: ${hint}` }
    ],
    structuredContent: { error: message, errorClass, hint }
  };
}

/**
 * Narrowest choke point covering all tools: wraps a tool handler body so
 * successes flow through the unchanged toolResult envelope and failures
 * get an actionable hint via toolError.
 *
 * Adoption: `async input => toolResult(await runtime().x(...))`
 * becomes `input => guardToolHandler(() => runtime().x(...))`.
 */
export async function guardToolHandler<T>(fn: () => Promise<T>) {
  try {
    return toolResult(await fn());
  } catch (error) {
    return toolError(error);
  }
}
