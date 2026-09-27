import { describe, expect, it } from 'vitest';
import {
  classifyToolError,
  guardToolHandler,
  toolError,
  toolResult
} from '../src/mcp/result.js';
import { AmazonHttpError } from '../src/core/amazon-client.js';

describe('classifyToolError', () => {
  it('classifies Amazon 429 as throttling', () => {
    const classified = classifyToolError(new AmazonHttpError('throttled', 429, true));
    expect(classified.errorClass).toBe('throttling');
    expect(classified.hint).toContain('exponential backoff');
    expect(classified.hint).toContain('do not retry immediately in a tight loop');
  });

  it('classifies throttling from message alone (no status)', () => {
    const classified = classifyToolError(
      new Error('Request was throttled by Amazon')
    );
    expect(classified.errorClass).toBe('throttling');
  });

  it('classifies Amazon 401/403 as auth', () => {
    for (const status of [401, 403]) {
      const classified = classifyToolError(new AmazonHttpError('denied', status, false));
      expect(classified.errorClass).toBe('auth');
      expect(classified.hint).toContain('re-authorize');
      expect(classified.hint).toContain('do not retry with the same credentials');
    }
  });

  it('classifies token refresh failures as auth', () => {
    const classified = classifyToolError(
      new Error('LWA token request failed: 400')
    );
    expect(classified.errorClass).toBe('auth');
  });

  it('classifies unknown sellerId errors', () => {
    const classified = classifyToolError(
      new Error('Unknown sellerId "A123" for this login. Call list_connected_sellers.')
    );
    expect(classified.errorClass).toBe('unknown_seller');
    expect(classified.hint).toContain('list_connected_sellers');
  });

  it('classifies Zod validation errors as validation', () => {
    const zodish = { name: 'ZodError', message: 'invalid input' };
    const classified = classifyToolError(zodish);
    expect(classified.errorClass).toBe('validation');
    expect(classified.hint).toContain('Check the tool description');
  });

  it('classifies Amazon 400 as validation', () => {
    const classified = classifyToolError(new AmazonHttpError('bad request', 400, false));
    expect(classified.errorClass).toBe('validation');
  });

  it('classifies Amazon 5xx as transient', () => {
    const classified = classifyToolError(new AmazonHttpError('boom', 503, true));
    expect(classified.errorClass).toBe('transient');
    expect(classified.hint).toContain('Retry once after a short wait');
    expect(classified.hint).toContain('escalate to the user');
  });

  it('classifies network errors as transient', () => {
    const classified = classifyToolError(new TypeError('fetch failed'));
    expect(classified.errorClass).toBe('transient');
  });

  it('classifies anything else as unknown', () => {
    const classified = classifyToolError(new Error('something bizarre happened'));
    expect(classified.errorClass).toBe('unknown');
    expect(classified.hint).toContain('Ask the user; do not retry blindly');
  });
});

describe('toolError', () => {
  it('returns an isError envelope with the original message plus hint', () => {
    const result = toolError(new AmazonHttpError('throttled', 429, true));
    expect(result.isError).toBe(true);
    expect(result.content).toHaveLength(1);
    const text = (result.content[0] as { text: string }).text;
    expect(text).toContain('throttled');
    expect(text).toContain('Hint:');
    expect(text).toContain('exponential backoff');
    const structured = result.structuredContent as Record<string, unknown>;
    expect(structured.error).toBe('throttled');
    expect(structured.errorClass).toBe('throttling');
    expect(structured.hint).toContain('exponential backoff');
  });

  it('handles non-Error thrown values', () => {
    const result = toolError('plain string failure');
    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain(
      'plain string failure'
    );
  });
});

describe('toolResult backward compatibility', () => {
  it('keeps the success envelope shape unchanged (additive only)', () => {
    const result = toolResult({ a: 1 });
    // No error fields leak into success results.
    expect('isError' in result).toBe(false);
    expect('hint' in result).toBe(false);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe('text');
    expect(result.content[0].text).toBe(JSON.stringify({ a: 1 }, null, 2));
    expect(result.structuredContent).toEqual({ a: 1 });
  });

  it('wraps primitives in { value } exactly as before', () => {
    const result = toolResult(42);
    expect(result.structuredContent).toEqual({ value: 42 });
    expect(result.content[0].text).toBe('42');
  });

  it('wraps arrays in { items } so structuredContent is always an object', () => {
    const result = toolResult([{ a: 1 }, { a: 2 }]);
    // MCP requires structuredContent to be a record; a bare array is rejected
    // by strict clients (e.g. ChatGPT).
    expect(Array.isArray(result.structuredContent)).toBe(false);
    expect(result.structuredContent).toEqual({ items: [{ a: 1 }, { a: 2 }] });
    // The human-readable text content keeps the raw array shape.
    expect(result.content[0].text).toBe(JSON.stringify([{ a: 1 }, { a: 2 }], null, 2));
  });
});

describe('guardToolHandler', () => {
  it('passes successes through the unchanged toolResult envelope', async () => {
    const result = await guardToolHandler(async () => ({ a: 1 }));
    expect('isError' in result).toBe(false);
    expect(result.structuredContent).toEqual({ a: 1 });
  });

  it('converts failures into hinted toolError envelopes', async () => {
    const result = (await guardToolHandler(async () => {
      throw new AmazonHttpError('denied', 401, false);
    })) as { isError?: boolean; structuredContent?: Record<string, unknown> };
    expect(result.isError).toBe(true);
    expect(result.structuredContent?.hint).toContain('re-authorize');
  });
});
