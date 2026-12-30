import { useState, useEffect, useCallback } from "react";
import { fetchProviderModels } from "@/features/ai-config/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import {
  PROVIDER_META,
  providerLabels,
  providerTheme,
  defaultModelMap,
  detectProvider,
  getPurposeLabel,
} from "../constants/superAdminConstants.js";

export const LAST_STEP = 4;

function cleanRawKey(val) {
  if (!val) return "";
  let clean = val.trim();
  // Strip export KEY= or set KEY= prefixes if copied from terminal
  clean = clean.replace(/^(?:export\s+)?[A-Z0-9_]+\s*=\s*/i, "");
  // Strip surrounding quotes or backticks
  clean = clean.replace(/^["'`]|["'`]$/g, "");
  return clean.trim();
}

/** State and actions of the "Add New LLM" wizard. */
export default function useLlmWizard({
  isOpen,
  initialPurpose,
  initialProvider,
  initialStep,
  aiState,
  onSaveLlm,
  onSaveCard,
  onTestInlineKey,
}) {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [selectedPurpose, setSelectedPurpose] = useState(initialPurpose);
  const [selectedProvider, setSelectedProvider] = useState(initialProvider);
  const [apiKey, setApiKey] = useState("");
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [selectedModel, setSelectedModel] = useState(
    aiState?.[initialPurpose]?.[initialProvider]?.model || defaultModelMap[initialProvider] || ""
  );
  const [testResult, setTestResult] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  // Dynamic Model Fetching state
  const [fetchedModels, setFetchedModels] = useState([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [fetchModelsError, setFetchModelsError] = useState(null);
  const [isCustomModelMode, setIsCustomModelMode] = useState(false);

  // Sync state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(initialStep || 1);
      setSelectedPurpose(initialPurpose || "pdf");
      setSelectedProvider(initialProvider || "gemini");
      setApiKey("");
      setShowKeySecret(false);
      setTestResult(null);
      setIsTesting(false);
      setFetchedModels([]);
      setFetchModelsError(null);
      setIsCustomModelMode(false);
      const prov = initialProvider || "gemini";
      const pur = initialPurpose || "pdf";
      setSelectedModel(aiState?.[pur]?.[prov]?.model || defaultModelMap[prov] || "");
    }
  }, [isOpen, initialPurpose, initialProvider, initialStep, aiState]);

  const handleSelectProvider = (prov) => {
    setSelectedProvider(prov);
    const existingModel = aiState?.[selectedPurpose]?.[prov]?.model;
    setSelectedModel(existingModel || defaultModelMap[prov] || "");
    setFetchedModels([]);
    setFetchModelsError(null);
    setTestResult(null);
    setIsCustomModelMode(false);
  };

  const currentProviderMeta = PROVIDER_META[selectedProvider] || PROVIDER_META.gemini;
  const currentProviderTheme = providerTheme[selectedProvider] || providerTheme.gemini;
  const currentProviderKeys = aiState?.[selectedPurpose]?.[selectedProvider]?.list || [];
  const detectedKeyProvider = detectProvider(apiKey);

  const parsedKeys = apiKey
    .split(/[,\n]/)
    .map((k) => cleanRawKey(k))
    .filter(Boolean);

  const isKeyEmpty = parsedKeys.length === 0;
  const hasExistingKeys = currentProviderKeys.length > 0;
  /** A typed key, or one already stored for this purpose and provider. */
  const hasUsableKey = !isKeyEmpty || hasExistingKeys;
  const purposeLabel = getPurposeLabel(selectedPurpose);

  const loadLiveModels = useCallback(async () => {
    const keyToUse = parsedKeys[0];
    setIsFetchingModels(true);
    setFetchModelsError(null);
    try {
      const res = await fetchProviderModels({
        provider: selectedProvider,
        apiKey: keyToUse || undefined,
        purpose: selectedPurpose,
      });

      if (res.success && Array.isArray(res.models) && res.models.length > 0) {
        setFetchedModels(res.models);
        if (!selectedModel) {
          const defaultMod = res.models.find((m) => m.isDefault);
          setSelectedModel(defaultMod ? defaultMod.id : res.models[0].id);
        }
      } else {
        setFetchModelsError(
          res.message || `No models returned from ${providerLabels[selectedProvider]} API.`
        );
      }
    } catch (err) {
      const msg =
        getErrorMessage(err, `Failed to fetch live models from ${providerLabels[selectedProvider]} API.`);
      setFetchModelsError(msg);
    } finally {
      setIsFetchingModels(false);
    }
  }, [selectedProvider, parsedKeys, selectedPurpose, selectedModel]);

  useEffect(() => {
    if (isOpen && currentStep === LAST_STEP) {
      loadLiveModels();
    }
  }, [isOpen, currentStep, selectedProvider]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunInlineTest = async () => {
    const keyToTest = parsedKeys[0];
    if (!keyToTest) return;
    setIsTesting(true);
    setTestResult({ state: "testing" });
    try {
      const res = await onTestInlineKey(selectedProvider, selectedModel, keyToTest);
      setTestResult(res);
    } catch (err) {
      setTestResult({ state: "fail", message: err?.message || "Failed to test key" });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = useCallback(async () => {
    const modelToSave = (selectedModel || "").trim() || defaultModelMap[selectedProvider] || "";
    const payload = {
      purpose: selectedPurpose,
      provider: selectedProvider,
      key: parsedKeys.join(","),
      model: modelToSave,
    };
    if (onSaveLlm) {
      await onSaveLlm(payload);
    } else if (onSaveCard) {
      await onSaveCard(payload);
    }
  }, [selectedPurpose, selectedProvider, parsedKeys, selectedModel, onSaveLlm, onSaveCard]);

  const handleKeyDown = useCallback(
    (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        if (currentStep >= 3 && !hasUsableKey) return;
        if (currentStep === LAST_STEP) handleSubmit();
        else setCurrentStep((s) => s + 1);
      }
    },
    [currentStep, hasUsableKey, handleSubmit]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  return {
    currentStep,
    setCurrentStep,
    selectedPurpose,
    setSelectedPurpose,
    selectedProvider,
    handleSelectProvider,
    apiKey,
    handleApiKeyChange: (value) => {
      setApiKey(value);
      setTestResult(null);
    },
    showKeySecret,
    toggleShowKeySecret: () => setShowKeySecret((shown) => !shown),
    selectedModel,
    setSelectedModel,
    testResult,
    isTesting,
    fetchedModels,
    isFetchingModels,
    fetchModelsError,
    isCustomModelMode,
    setIsCustomModelMode,
    currentProviderMeta,
    currentProviderTheme,
    currentProviderKeys,
    detectedKeyProvider,
    parsedKeys,
    isKeyEmpty,
    hasExistingKeys,
    hasUsableKey,
    purposeLabel,
    loadLiveModels,
    handleRunInlineTest,
    handleSubmit,
  };
}
