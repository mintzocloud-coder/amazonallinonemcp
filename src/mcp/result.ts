import { redact } from '../core/redaction.js';

export function toolResult(value: unknown) {
  const safeValue = redact(value);
  const structured =
    safeValue && typeof safeValue === 'object'
      ? safeValue as Record<string, unknown>
      : { value: safeValue };

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(safeValue, null, 2) }],
    structuredContent: structured
  };
}
