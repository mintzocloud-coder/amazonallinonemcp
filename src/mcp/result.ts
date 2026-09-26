export function toolResult(value: unknown) {
  const structured =
    value && typeof value === 'object'
      ? value as Record<string, unknown>
      : { value };
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: structured
  };
}
