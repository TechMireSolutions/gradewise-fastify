"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/cn.js";
import { focusRing, iconBadge } from "@/lib/ui.js";
import {
  FaRobot,
  FaTimes,
  FaFileAlt,
  FaServer,
  FaKey,
  FaMicrochip,
  FaCheck,
  FaArrowRight,
  FaArrowLeft,
  FaSave,
} from "react-icons/fa";
import { LoadingSpinner, Button, StatusBadge } from "@/components/ui/index.js";
import { fetchProviderModels } from "@/features/ai-config/api.js";
import {
  PROVIDER_META,
  providerLabels,
  providerTheme,
  defaultModelMap,
  detectProvider,
} from "../hooks/useSuperAdminApiConfig.js";
import { getPurposeLabel } from "../constants/superAdminConstants.js";
import StepPurpose from "./llm-wizard/StepPurpose.jsx";
import StepProvider from "./llm-wizard/StepProvider.jsx";
import StepApiKey from "./llm-wizard/StepApiKey.jsx";
import StepModelSelection from "./llm-wizard/StepModelSelection.jsx";

const STEPS = [
  { step: 1, label: "Purpose", Icon: FaFileAlt },
  { step: 2, label: "Provider", Icon: FaServer },
  { step: 3, label: "API Key", Icon: FaKey },
  { step: 4, label: "Model", Icon: FaMicrochip },
];

function cleanRawKey(val) {
  if (!val) return "";
  let clean = val.trim();
  // Strip export KEY= or set KEY= prefixes if copied from terminal
  clean = clean.replace(/^(?:export\s+)?[A-Z0-9_]+\s*=\s*/i, "");
  // Strip surrounding quotes or backticks
  clean = clean.replace(/^["'`]|["'`]$/g, "");
  return clean.trim();
}

export default function AddNewLlmModal({
  isOpen,
  onClose,
  initialPurpose = "pdf",
  initialProvider = "gemini",
  initialStep = 1,
  aiState,
  configLoading,
  onSaveLlm,
  onSaveCard,
  onTestInlineKey,
  totalPdfKeys = 0,
  totalTextKeys = 0,
  totalGradingKeys = 0,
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
        err?.response?.data?.message ||
        err?.message ||
        `Failed to fetch live models from ${providerLabels[selectedProvider]} API.`;
      setFetchModelsError(msg);
    } finally {
      setIsFetchingModels(false);
    }
  }, [selectedProvider, parsedKeys, selectedPurpose, selectedModel]);

  useEffect(() => {
    if (isOpen && currentStep === 4) {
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
      if (e.key === "Escape" && !configLoading && !isTesting && !isFetchingModels) {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        if (currentStep === 4) {
          if (!isKeyEmpty || hasExistingKeys) {
            handleSubmit();
          }
        } else if (currentStep < 4) {
          if (currentStep === 3 && isKeyEmpty && !hasExistingKeys) return;
          setCurrentStep((s) => s + 1);
        }
      }
    },
    [onClose, configLoading, isTesting, isFetchingModels, currentStep, isKeyEmpty, hasExistingKeys, handleSubmit]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain flex items-center justify-center animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !configLoading && !isTesting && !isFetchingModels) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-llm-title"
        className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto overscroll-contain transition duration-300 relative my-auto flex flex-col"
      >
        {/* Sticky Header */}
        <div className="sticky top-0 bg-input/95 backdrop-blur-md px-6 py-5 border-b border-border flex items-center justify-between gap-4 z-20">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className={cn("p-2.5 rounded-xl shadow-md", iconBadge)}>
              <FaRobot className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="add-llm-title" className="text-xl sm:text-2xl font-bold text-foreground truncate">
                  Add New LLM
                </h2>
                <StatusBadge variant="info">
                  Step {currentStep} of 4
                </StatusBadge>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                Configure foundation model keys and active models for educational workflows
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={configLoading || isTesting || isFetchingModels}
            aria-label="Close dialog"
            className={cn(
              "p-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-btn-secondary transition active:scale-95 disabled:opacity-50 cursor-pointer",
              focusRing
            )}
          >
            <FaTimes className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Tracker */}
        <div className="px-6 py-4 border-b border-border bg-surface-elevated/40">
          <nav aria-label="Add LLM Progress" className="flex items-center justify-between max-w-2xl mx-auto">
            {STEPS.map(({ step, label, Icon }, idx) => {
              const isPassed = currentStep > step;
              const isCurrent = currentStep === step;
              const canJump = isPassed;

              return (
                <div key={step} className="flex items-center flex-1 last:flex-none">
                  <button
                    type="button"
                    onClick={() => canJump && setCurrentStep(step)}
                    disabled={!canJump}
                    className={cn(
                      "flex items-center gap-2 text-start transition duration-200 group cursor-pointer",
                      !canJump && "cursor-default opacity-85",
                      focusRing
                    )}
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition shadow-sm flex-shrink-0",
                        isCurrent
                          ? "bg-indigo-600 text-white ring-2 ring-indigo-500/40 ring-offset-2 ring-offset-card"
                          : isPassed
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-btn-secondary text-muted-foreground border border-border"
                      )}
                    >
                      {isPassed ? <FaCheck className="w-3.5 h-3.5" /> : step}
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5">
                      <Icon
                        className={cn(
                          "w-3 h-3 flex-shrink-0",
                          isCurrent
                            ? "text-indigo-600 dark:text-indigo-400"
                            : isPassed
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground"
                        )}
                      />
                      <span
                        className={cn(
                          "text-xs font-semibold block leading-tight",
                          isCurrent
                            ? "text-foreground"
                            : isPassed
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-muted-foreground"
                        )}
                      >
                        {label}
                      </span>
                    </span>
                  </button>

                  {idx < STEPS.length - 1 && (
                    <div className="flex-1 mx-2 sm:mx-4 h-0.5 bg-border relative">
                      <div
                        className={cn(
                          "h-full transition duration-300",
                          isPassed ? "bg-emerald-500 w-full" : "w-0"
                        )}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Modal Body: Active Step Content */}
        <div className="p-6 sm:p-8 flex-1 overflow-y-auto space-y-6">
          {currentStep === 1 && (
            <StepPurpose
              selectedPurpose={selectedPurpose}
              onSelectPurpose={setSelectedPurpose}
              totalPdfKeys={totalPdfKeys}
              totalTextKeys={totalTextKeys}
              totalGradingKeys={totalGradingKeys}
              purposeLabel={purposeLabel}
            />
          )}

          {currentStep === 2 && (
            <StepProvider
              selectedPurpose={selectedPurpose}
              selectedProvider={selectedProvider}
              onSelectProvider={handleSelectProvider}
              aiState={aiState}
              purposeLabel={purposeLabel}
            />
          )}

          {currentStep === 3 && (
            <StepApiKey
              selectedProvider={selectedProvider}
              currentProviderMeta={currentProviderMeta}
              currentProviderTheme={currentProviderTheme}
              currentProviderKeys={currentProviderKeys}
              hasExistingKeys={hasExistingKeys}
              purposeLabel={purposeLabel}
              apiKey={apiKey}
              onApiKeyChange={(val) => {
                setApiKey(val);
                setTestResult(null);
              }}
              showKeySecret={showKeySecret}
              onToggleShowKeySecret={() => setShowKeySecret((s) => !s)}
              parsedKeys={parsedKeys}
              isKeyEmpty={isKeyEmpty}
              detectedKeyProvider={detectedKeyProvider}
              onSelectProvider={handleSelectProvider}
              isTesting={isTesting}
              configLoading={configLoading}
              testResult={testResult}
              onRunInlineTest={handleRunInlineTest}
            />
          )}

          {currentStep === 4 && (
            <StepModelSelection
              selectedPurpose={selectedPurpose}
              selectedProvider={selectedProvider}
              currentProviderMeta={currentProviderMeta}
              currentProviderTheme={currentProviderTheme}
              currentProviderKeys={currentProviderKeys}
              purposeLabel={purposeLabel}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              fetchedModels={fetchedModels}
              isFetchingModels={isFetchingModels}
              fetchModelsError={fetchModelsError}
              onLoadLiveModels={loadLiveModels}
              isCustomModelMode={isCustomModelMode}
              onSetCustomModelMode={setIsCustomModelMode}
              configLoading={configLoading}
              isKeyEmpty={isKeyEmpty}
              parsedKeys={parsedKeys}
            />
          )}
        </div>

        {/* Modal Sticky Footer Controls */}
        <div className="sticky bottom-0 bg-input/95 backdrop-blur-md px-6 py-4 border-t border-border flex flex-wrap items-center justify-between gap-3 z-20">
          <div>
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                disabled={configLoading || isTesting || isFetchingModels}
                className="gap-2 min-h-[44px]"
              >
                <FaArrowLeft className="w-3.5 h-3.5" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={configLoading || isTesting || isFetchingModels}
                className="min-h-[44px]"
              >
                Cancel
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {currentStep < 4 ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  if (currentStep === 1) setCurrentStep(2);
                  else if (currentStep === 2) setCurrentStep(3);
                  else if (currentStep === 3) setCurrentStep(4);
                }}
                disabled={
                  (currentStep === 3 && isKeyEmpty && !hasExistingKeys) ||
                  configLoading ||
                  isTesting ||
                  isFetchingModels
                }
                className="gap-2 min-h-[44px] shadow-md shadow-indigo-500/20"
              >
                <span>
                  {currentStep === 1
                    ? "Continue to Provider"
                    : currentStep === 2
                    ? "Continue to API Key"
                    : isKeyEmpty && hasExistingKeys
                    ? "Skip to Live Models"
                    : "Continue to Live Models"}
                </span>
                <FaArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmit}
                disabled={
                  configLoading ||
                  isTesting ||
                  isFetchingModels ||
                  !selectedModel ||
                  (isKeyEmpty && !hasExistingKeys)
                }
                className="gap-2 min-h-[44px] shadow-md shadow-indigo-500/20"
              >
                {configLoading ? (
                  <>
                    <LoadingSpinner size="sm" /> Activating LLM…
                  </>
                ) : (
                  <>
                    <FaSave className="w-3.5 h-3.5" /> Save &amp; Activate LLM
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
