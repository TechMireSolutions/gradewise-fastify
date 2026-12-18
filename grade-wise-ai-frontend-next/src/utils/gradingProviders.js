/**
 * Client-side metadata for optional student-supplied grading providers.
 * Keep this list in sync with backend `src/ai/constants.ts` PROVIDER_TYPES /
 * AI_DEFAULT_MODELS.
 */
export const GRADING_PROVIDERS = [
  { value: "gemini", label: "Google Gemini", defaultModel: "gemini-2.5-flash" },
  { value: "groq", label: "Groq", defaultModel: "openai/gpt-oss-120b" },
  { value: "openai", label: "OpenAI", defaultModel: "gpt-4o-mini" },
  { value: "claude", label: "Anthropic Claude", defaultModel: "claude-sonnet-4-6" },
  { value: "mistral", label: "Mistral", defaultModel: "mistral-small-latest" },
  { value: "deepseek", label: "DeepSeek", defaultModel: "deepseek-chat" },
];

const PROVIDER_VALUES = new Set(GRADING_PROVIDERS.map((provider) => provider.value));

export function getDefaultGradingModel(provider) {
  const match = GRADING_PROVIDERS.find((entry) => entry.value === provider);
  return match?.defaultModel ?? GRADING_PROVIDERS[0].defaultModel;
}

export function createDefaultByok() {
  const first = GRADING_PROVIDERS[0];
  return { provider: first.value, model: first.defaultModel, apiKey: "" };
}

/**
 * Returns a validation message when the student has started entering BYOK
 * settings, or null when BYOK is unused (blank key) or valid.
 */
export function validateByok(value = {}) {
  const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";
  if (!apiKey) return null;

  if (!PROVIDER_VALUES.has(value.provider)) {
    return "Choose a supported AI provider.";
  }
  const model = typeof value.model === "string" ? value.model.trim() : "";
  if (!model) return "Enter a model name for the selected provider.";
  if (apiKey.length > 4096) return "The API key is too long.";
  if (model.length > 200) return "The model name is too long.";
  return null;
}

/**
 * Builds the optional submit-body `byok` object. Returns undefined when the
 * student left the API key blank, so the platform's configured grader is used.
 */
export function buildByokPayload(value = {}) {
  const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";
  if (!apiKey) return undefined;
  if (validateByok({ ...value, apiKey })) return undefined;
  return {
    provider: value.provider,
    apiKey,
    model: value.model.trim(),
  };
}
