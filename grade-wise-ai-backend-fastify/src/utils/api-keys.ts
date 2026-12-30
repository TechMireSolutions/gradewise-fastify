/** Splits a comma-separated key list as stored in system_configs or the environment. */
export function splitKeyList(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
}

export function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.substring(0, 6)}••••${key.substring(key.length - 4)}`;
}

/** Removes an API key (raw or URL-encoded) from a message before it is logged or returned. */
export function redactApiKey(message: string, apiKey: string | undefined): string {
  if (!apiKey) return message;
  return message
    .split(apiKey).join("[redacted]")
    .split(encodeURIComponent(apiKey)).join("[redacted]");
}
