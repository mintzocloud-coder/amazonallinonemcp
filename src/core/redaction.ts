const SECRET_KEY = /^(authorization|cookie|password|passwd|secret|secrets|secretKey|secret_key|clientSecret|client_secret|clientId|client_id|accessToken|access_token|refreshToken|refresh_token|restrictedDataToken|restricted_data_token|idToken|id_token|token|apiKey|api_key|apiSecret|api_secret|sessionToken|session_token|authToken|auth_token|bearer)$/i;
// Exact key matches only (anchors on both ends), case-insensitive, covering
// camelCase, PascalCase and snake_case variants. Bare `token` is included:
// opaque tokens are secret-adjacent. Anchoring keeps pagination keys such as
// nextToken/pageToken untouched (see redaction tests).
// Key-name PII blocklist: exact key matches only (anchors on both ends).
// Includes snake_case and common bare variants because real API payloads
// mix conventions (buyerEmail vs buyer_email, phoneNumber vs phone) and
// generic keys (email, city) carry PII by value. Deliberately excludes bare
// `name`, `state`, `country`: in Amazon payloads these are overwhelmingly
// non-PII (campaign names, job states, marketplace countries); person names
// are covered by the first/last/full variants and buyer containers.
const PII_KEY = /^(buyerEmail|buyer_email|buyerName|buyer_name|buyerInfo|customerName|customer_name|recipient|recipientName|email|emailAddress|email_address|phone|phoneNumber|phone_number|mobile|mobileNumber|mobile_number|telephone|fullName|full_name|firstName|first_name|lastName|last_name|address|streetAddress|street_address|addressLine\d*|address_line\d*|shippingAddress|deliveryAddress|shipTo|shipFrom|city|postalCode|postal_code|zip|zipCode|zip_code)$/i;

// High-confidence PII shapes inside free-text string values. Deliberately
// narrow: email must have a dotted TLD; phone needs a leading +,
// a parenthesized area code, or >= 11 digit/separator chars (so short
// numbers, dates and prices pass through untouched).
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const PHONE_RE = /\+[\d().\-\s]{7,}\d|\(\d{2,4}\)[\d().\-\s]{4,}\d|\b\d[\d().\-\s]{9,}\d\b/g;
// Amazon order IDs (###-#######-#######) look phone-like; they are known
// non-PII identifiers and must never be redacted.
const ORDER_ID_RE = /\d{3}-\d{7}-\d{7}/;

function redactPiiInText(value: string): string {
  const withEmails = value.replace(EMAIL_RE, '[redacted]');
  // Skip phone redaction for any value containing an order-ID shape: an
  // aggressive phone pattern would otherwise eat order IDs.
  if (ORDER_ID_RE.test(withEmails)) return withEmails;
  return withEmails.replace(PHONE_RE, '[redacted]');
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 12) return '[truncated]';
  if (Array.isArray(value)) return value.map(v => redact(v, depth + 1));
  if (typeof value === 'string') return redactPiiInText(value);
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
