const SECRET_KEY = /^(authorization|cookie|password|clientSecret|secret|accessToken|refreshToken|restrictedDataToken|idToken)$/i;
const PII_KEY = /^(buyerEmail|buyerName|buyerInfo|recipient|recipientName|phone|phoneNumber|address|shippingAddress|deliveryAddress|shipTo|shipFrom|postalCode|addressLine\d*)$/i;

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 12) return '[truncated]';
  if (Array.isArray(value)) return value.map(v => redact(v, depth + 1));
  if (!value || typeof value !== 'object') return value;

  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(key) || PII_KEY.test(key)) {
      out[key] = '[redacted]';
    } else {
      out[key] = redact(item, depth + 1);
    }
  }
  return out;
}
