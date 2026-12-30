export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function stripCodeFences(raw: string): string {
  return raw.replace(/```(?:json)?/gi, "").trim();
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Reads the JSON in an AI reply, tolerating code fences and text around it.
 * Returns undefined when no complete object or array can be parsed.
 */
export function parseAiJson(raw: string): unknown {
  const cleaned = stripCodeFences(raw);
  const whole = tryParse(cleaned);
  if (whole !== undefined) return whole;

  for (const [open, close] of [["{", "}"], ["[", "]"]] as const) {
    const start = cleaned.indexOf(open);
    const end = cleaned.lastIndexOf(close);
    const parsed = start >= 0 && end > start ? tryParse(cleaned.slice(start, end + 1)) : undefined;
    if (parsed !== undefined) return parsed;
  }
  return undefined;
}
