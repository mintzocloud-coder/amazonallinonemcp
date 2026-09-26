import { describe, expect, it } from 'vitest';
import { redact } from '../src/core/redaction.js';

describe('redaction', () => {
  it('removes PII and secrets', () => {
    const value = redact({
      buyerEmail: 'a@b.com',
      addressLine1: 'x',
      nested: { accessToken: 'secret', ok: 1 }
    }) as Record<string, any>;

    expect(value.buyerEmail).toBe('[redacted]');
    expect(value.addressLine1).toBe('[redacted]');
    expect(value.nested.accessToken).toBe('[redacted]');
    expect(value.nested.ok).toBe(1);
  });
});
