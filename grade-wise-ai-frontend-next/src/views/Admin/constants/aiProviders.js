export const ALL_PROVIDERS = ["gemini", "groq", "openai", "claude", "mistral", "deepseek"];

/** What a configured key is used for. */
const PURPOSE_LABELS = {
  pdf: "PDF Reading",
  text: "Text Generation",
  grading: "Grading & Rubrics",
};

export const ALL_PURPOSES = Object.keys(PURPOSE_LABELS);

export const PROVIDER_META = {
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    badge: "Reads PDFs",
    tagline: "Reads scanned PDFs and long documents",
    description: "Google models that read text and images. A good fit for syllabi, diagrams and lecture notes in PDF.",
    defaultModel: "gemini-3.5-flash-lite",
    keyPrefix: "AIza... or AQ....",
    keyPlaceholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/app/apikey",
  },
  groq: {
    id: "groq",
    name: "Groq AI",
    badge: "Fast",
    tagline: "Short response times",
    description: "Runs open-weight models such as GPT-OSS 120B, Llama 4 and Qwen 3.6.",
    defaultModel: "openai/gpt-oss-120b",
    keyPrefix: "gsk_...",
    keyPlaceholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    badge: "General use",
    tagline: "GPT-4o, GPT-5 series and o3 models",
    description: "Suits science and maths questions, several languages and marking against a rubric.",
    defaultModel: "gpt-4o-mini",
    keyPrefix: "sk-proj-... or sk-...",
    keyPlaceholder: "sk-proj-...",
    docsUrl: "https://platform.openai.com/api-keys",
  },
  claude: {
    id: "claude",
    name: "Anthropic Claude",
    badge: "Written answers",
    tagline: "Suits marking long written answers",
    description: "Claude Sonnet and Haiku models. A good fit for detailed rubrics and longer feedback.",
    defaultModel: "claude-sonnet-4-6",
    keyPrefix: "sk-ant-...",
    keyPlaceholder: "sk-ant-api03-...",
    docsUrl: "https://console.anthropic.com/settings/keys",
  },
  mistral: {
    id: "mistral",
    name: "Mistral AI",
    badge: "Multilingual",
    tagline: "Open and commercial models",
    description: "Mistral Large and Nemo work in English, Urdu, Arabic and French.",
    defaultModel: "mistral-large-latest",
    keyPrefix: "32 hex characters",
    keyPlaceholder: "a1b2c3d4e5f6...",
    docsUrl: "https://console.mistral.ai/api-keys",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    badge: "Low cost",
    tagline: "DeepSeek Chat and Reasoner models",
    description: "Lower cost per question, for marking large numbers of answers.",
    defaultModel: "deepseek-chat",
    keyPrefix: "sk-...",
    keyPlaceholder: "sk-...",
    docsUrl: "https://platform.deepseek.com/api_keys",
  },
};

const mapProviders = (field) =>
  Object.fromEntries(ALL_PROVIDERS.map((id) => [id, PROVIDER_META[id][field]]));

export const defaultModelMap = mapProviders("defaultModel");
export const providerLabels = mapProviders("name");

export function buildInitialState() {
  const perProvider = () =>
    Object.fromEntries(
      ALL_PROVIDERS.map((p) => [
        p,
        { model: defaultModelMap[p], newKeys: "", keysDirty: false, list: [], testStatus: {} },
      ])
    );
  return Object.fromEntries(ALL_PURPOSES.map((purpose) => [purpose, perProvider()]));
}

export function getPurposeLabel(purpose) {
  return PURPOSE_LABELS[purpose] || purpose;
}

export function detectProvider(text) {
  if (!text) return null;
  const k = text.split(",")[0].trim();
  if (!k) return null;
  if (k.startsWith("sk-ant-")) return "claude";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-proj-") || k.startsWith("sk-svcacct-") || k.startsWith("sk-")) return "openai";
  if (k.startsWith("AIza") || k.startsWith("AQ.")) return "gemini";
  if (/^[a-zA-Z0-9]{32}$/.test(k)) return "mistral";
  return null;
}
