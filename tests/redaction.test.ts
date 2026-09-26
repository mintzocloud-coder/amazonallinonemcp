import { describe, expect, it } from 'vitest';
import { redact } from '../src/core/redaction.js';

describe('redaction', () => {
  it('removes PII and secrets but preserves pagination tokens', () => {
    const value = redact({
      buyerEmail: 'a@b.com',
      addressLine1: 'x',
      nextToken: 'page-2',
      pageToken: 'page-3',
      nested: { accessToken: 'secret', ok: 1 }
    }) as Record<string, any>;

    expect(value.buyerEmail).toBe('[redacted]');
    expect(value.addressLine1).toBe('[redacted]');
    expect(value.nested.accessToken).toBe('[redacted]');
    expect(value.nested.ok).toBe(1);
    expect(value.nextToken).toBe('page-2');
    expect(value.pageToken).toBe('page-3');
  });

  it('redacts snake_case and bare PII key variants', () => {
    const value = redact({
      buyer_email: 'a@b.com',
      buyer_name: 'Jane',
      customer_name: 'Jane',
      email: 'jane@example.com',
      phone_number: '555-123-4567',
      city: 'Surat',
      first_name: 'Jane',
      lastName: 'Doe',
      postal_code: '395001',
      address_line2: 'Apt 4'
    }) as Record<string, any>;

    for (const key of Object.keys(value)) {
      expect(value[key]).toBe('[redacted]');
    }
  });

  it('preserves bare `name` but redacts person-name variants and secret shapes', () => {
    // Bare `name` is overwhelmingly non-PII in Amazon payloads (campaign
    // names, product names); person names are covered by the fullName /
    // firstName / lastName / buyerName / customerName / recipientName
    // variants above.
    const value = redact({
      name: 'Spring Sale Campaign',
      fullName: 'Jane Doe',
      buyerName: 'Jane',
      access_token: 'sekret',
      refresh_token: 'sekret',
      client_secret: 'sekret',
      client_id: 'amzn1.app.x',
      token: 'sekret',
      api_key: 'sekret',
      SessionToken: 'sekret',
      nextToken: 'page-2',
      pageToken: 'page-3'
    }) as Record<string, any>;

    expect(value.name).toBe('Spring Sale Campaign');
    expect(value.fullName).toBe('[redacted]');
    expect(value.buyerName).toBe('[redacted]');
    expect(value.access_token).toBe('[redacted]');
    expect(value.refresh_token).toBe('[redacted]');
    expect(value.client_secret).toBe('[redacted]');
    expect(value.client_id).toBe('[redacted]');
    expect(value.token).toBe('[redacted]');
    expect(value.api_key).toBe('[redacted]');
    expect(value.SessionToken).toBe('[redacted]');
    // Pagination tokens must survive: exact-match anchoring keeps
    // nextToken/pageToken distinct from bare `token`.
    expect(value.nextToken).toBe('page-2');
    expect(value.pageToken).toBe('page-3');
  });

  it('redacts PII inside arrays and deep nesting', () => {
    const value = redact({
      orders: [
        { buyerEmail: 'a@b.com', orderId: '123-4567890-1234567' },
        { notes: ['call jane@example.com', 'plain note'] }
      ],
      deep: { deeper: { city: 'Rajkot', qty: 5 } }
    }) as any;

    expect(value.orders[0].buyerEmail).toBe('[redacted]');
    expect(value.orders[0].orderId).toBe('123-4567890-1234567');
    expect(value.orders[1].notes[0]).toBe('call [redacted]');
    expect(value.orders[1].notes[1]).toBe('plain note');
    expect(value.deep.deeper.city).toBe('[redacted]');
    expect(value.deep.deeper.qty).toBe(5);
  });

  it('redacts emails and phone-like strings embedded in free text', () => {
    expect(redact('call jane@example.com today')).toBe('call [redacted] today');
    expect(redact('reach me at +1 (555) 123-4567 tomorrow')).toBe(
      'reach me at [redacted] tomorrow'
    );
    expect(redact('ph: 555-123-4567')).toBe('ph: [redacted]');
  });

  it('does not redact order IDs, ASINs, dates or short numbers', () => {
    expect(redact('123-4567890-1234567')).toBe('123-4567890-1234567');
    expect(redact('B08N5WRWNW')).toBe('B08N5WRWNW');
    expect(redact('2024-01-15')).toBe('2024-01-15');
    expect(redact('qty 5 pcs, price 19.99')).toBe('qty 5 pcs, price 19.99');
    const value = redact({
      orderId: '123-4567890-1234567',
      amazonOrderId: '123-4567890-1234567',
      note: 'order 123-4567890-1234567 shipped'
    }) as Record<string, any>;
    expect(value.orderId).toBe('123-4567890-1234567');
    expect(value.amazonOrderId).toBe('123-4567890-1234567');
    expect(value.note).toBe('order 123-4567890-1234567 shipped');
  });

  it('leaves non-string primitives untouched', () => {
    expect(redact(42)).toBe(42);
    expect(redact(null)).toBe(null);
    expect(redact(true)).toBe(true);
  });
});
