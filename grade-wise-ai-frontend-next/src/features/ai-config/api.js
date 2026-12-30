import apiClient from "@/lib/apiClient.js";

const fetchSummaryEntries = async () => {
  const { data: body } = await apiClient.get("/config/ai-summary");
  return body.success && Array.isArray(body.data) ? body.data : null;
};

export const listAiKeys = async (purpose, provider) => {
  const entries = await fetchSummaryEntries();
  if (!entries) return { success: false, keys: [], model: null };
  const pool = entries
    .find((entry) => entry.provider === provider)
    ?.purposes.find((item) => item.purpose === purpose);
  return {
    success: true,
    keys: (pool?.maskedKeys || []).map((snippet, index) => ({ index, snippet })),
    model: pool?.model || null,
  };
};

export const getAiSummary = async () => {
  const entries = await fetchSummaryEntries();
  if (!entries) return { success: false, summary: {} };
  const summary = { text: {}, pdf: {}, grading: {} };
  for (const { provider, purposes } of entries) {
    for (const { purpose, keyCount, model } of purposes) {
      summary[purpose][provider] = { count: keyCount, model };
    }
  }
  return { success: true, summary };
};

export const addAiKeys = async (purpose, provider, keys, model) => {
  const keysArray = typeof keys === "string"
    ? keys.split(",").map(k => k.trim()).filter(Boolean)
    : keys;
  const response = await apiClient.post("/config/ai-keys/add", { purpose, provider, keys: keysArray, model });
  return response.data;
};

export const setProviderModel = async (purpose, provider, model) => {
  const response = await apiClient.post("/config/ai-keys/model", { purpose, provider, model });
  return response.data;
};

export const deleteAiKey = async (purpose, provider, index) => {
  const response = await apiClient.post("/config/ai-keys/delete", {
    purpose,
    provider,
    keyIndex: index,
  });
  return response.data;
};

export const testStoredAiKey = async (purpose, provider, index) => {
  const response = await apiClient.post("/config/ai-keys/test", { purpose, provider, keyIndex: index });
  return response.data;
};

export const testInlineAiKey = async (provider, model, key) => {
  const response = await apiClient.post("/config/ai-keys/test-inline", { provider, model, apiKey: key });
  return response.data;
};

export const fetchProviderModels = async ({ provider, apiKey, purpose, keyIndex }) => {
  const response = await apiClient.post("/config/ai-keys/fetch-models", {
    provider,
    apiKey,
    purpose,
    keyIndex,
  });
  return response.data;
};

export const fetchByokPolicyApi = () =>
  apiClient.get("/config/byok-policy");

export const updateByokPolicyApi = (policy) =>
  apiClient.put("/config/byok-policy", policy);
