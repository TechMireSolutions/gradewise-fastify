/**
 * Gemini-only BYOK metadata and validation.
 * Keep the default model in sync with backend `src/ai/constants.ts`.
 */
export const GEMINI_PROVIDER = "gemini";
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_API_KEY_URL = "https://aistudio.google.com/app/apikey";

export function createDefaultByok() {
  return { provider: GEMINI_PROVIDER, model: GEMINI_MODEL, apiKey: "" };
}

export function isLikelyGeminiKey(apiKey) {
  return /^(AIza|AQ\.)/.test(String(apiKey ?? "").trim());
}

/**
 * Returns a validation message when the student has started entering a Gemini
 * key, or null when BYOK is unused (blank key) or valid.
 */
export function validateByok(value = {}) {
  const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";
  if (!apiKey) return null;

  if (value.provider && value.provider !== GEMINI_PROVIDER) {
    return "Only Google Gemini API keys are supported.";
  }
  if (!isLikelyGeminiKey(apiKey)) {
    return "Enter a Gemini API key from Google AI Studio (it usually starts with AIza or AQ.).";
  }
  if (apiKey.length > 4096) return "The API key is too long.";
  const model = typeof value.model === "string" ? value.model.trim() : "";
  if (model.length > 200) return "The model name is too long.";
  return null;
}

/**
 * Returns a required-field error for the current Super Admin policy, otherwise
 * the normal validation result.
 */
export function getByokRequirementError(value = {}, mode = "optional", hasSavedKey = false) {
  const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";
  if (mode === "required" && !apiKey && !hasSavedKey) {
    return "A Gemini API key is required by Super Admin before you can continue.";
  }
  return validateByok(value);
}

/**
 * Builds the optional submit-body `byok` object. Returns undefined when the
 * student left the API key blank, so the platform's configured grader is used.
 */
export function buildByokPayload(value = {}) {
  const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";
  if (!apiKey) return undefined;
  if (validateByok({ ...value, provider: GEMINI_PROVIDER, apiKey })) return undefined;
  return {
    provider: GEMINI_PROVIDER,
    apiKey,
    model: typeof value.model === "string" && value.model.trim()
      ? value.model.trim()
      : GEMINI_MODEL,
  };
}

/** Why a key test (a TanStack mutation) failed, or null when it has not. */
export function getKeyTestError({ data, isError, error }, fallback) {
  const result = data?.data?.data;
  if (result?.success === false) return result.error;
  return isError ? error?.message || fallback : null;
}
