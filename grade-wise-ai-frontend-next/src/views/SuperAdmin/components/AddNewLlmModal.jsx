"use client";

import { FaRobot } from "react-icons/fa";
import { StatusBadge, DialogShell } from "@/components/ui/index.js";
import useLlmWizard, { LAST_STEP } from "../hooks/useLlmWizard.js";
import StepPurpose from "./llm-wizard/StepPurpose.jsx";
import StepProvider from "./llm-wizard/StepProvider.jsx";
import StepApiKey from "./llm-wizard/StepApiKey.jsx";
import StepModelSelection from "./llm-wizard/StepModelSelection.jsx";
import WizardFooter from "./llm-wizard/WizardFooter.jsx";
import WizardProgress from "./llm-wizard/WizardProgress.jsx";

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
  const wizard = useLlmWizard({
    isOpen,
    initialPurpose,
    initialProvider,
    initialStep,
    aiState,
    onSaveLlm,
    onSaveCard,
    onTestInlineKey,
  });
  const isBusy = configLoading || wizard.isTesting || wizard.isFetchingModels;

  if (!isOpen) return null;

  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="Add New LLM"
      subtitle="Configure foundation model keys and active models for educational workflows"
      badge={<StatusBadge variant="info">Step {wizard.currentStep} of {LAST_STEP}</StatusBadge>}
      icon={<FaRobot className="w-5 h-5" aria-hidden="true" />}
      maxWidth="max-w-3xl"
      preventClose={isBusy}
    >
      <WizardProgress currentStep={wizard.currentStep} onGoToStep={wizard.setCurrentStep} />

      <div className="p-4 sm:p-8 space-y-6">
        {wizard.currentStep === 1 && (
          <StepPurpose
            selectedPurpose={wizard.selectedPurpose}
            onSelectPurpose={wizard.setSelectedPurpose}
            totalPdfKeys={totalPdfKeys}
            totalTextKeys={totalTextKeys}
            totalGradingKeys={totalGradingKeys}
            purposeLabel={wizard.purposeLabel}
          />
        )}

        {wizard.currentStep === 2 && (
          <StepProvider
            selectedPurpose={wizard.selectedPurpose}
            selectedProvider={wizard.selectedProvider}
            onSelectProvider={wizard.handleSelectProvider}
            aiState={aiState}
            purposeLabel={wizard.purposeLabel}
          />
        )}

        {wizard.currentStep === 3 && (
          <StepApiKey
            selectedProvider={wizard.selectedProvider}
            currentProviderMeta={wizard.currentProviderMeta}
            currentProviderTheme={wizard.currentProviderTheme}
            currentProviderKeys={wizard.currentProviderKeys}
            hasExistingKeys={wizard.hasExistingKeys}
            purposeLabel={wizard.purposeLabel}
            apiKey={wizard.apiKey}
            onApiKeyChange={wizard.handleApiKeyChange}
            showKeySecret={wizard.showKeySecret}
            onToggleShowKeySecret={wizard.toggleShowKeySecret}
            parsedKeys={wizard.parsedKeys}
            isKeyEmpty={wizard.isKeyEmpty}
            detectedKeyProvider={wizard.detectedKeyProvider}
            onSelectProvider={wizard.handleSelectProvider}
            isTesting={wizard.isTesting}
            configLoading={configLoading}
            testResult={wizard.testResult}
            onRunInlineTest={wizard.handleRunInlineTest}
          />
        )}

        {wizard.currentStep === 4 && (
          <StepModelSelection
            selectedPurpose={wizard.selectedPurpose}
            selectedProvider={wizard.selectedProvider}
            currentProviderMeta={wizard.currentProviderMeta}
            currentProviderTheme={wizard.currentProviderTheme}
            currentProviderKeys={wizard.currentProviderKeys}
            purposeLabel={wizard.purposeLabel}
            selectedModel={wizard.selectedModel}
            onSelectModel={wizard.setSelectedModel}
            fetchedModels={wizard.fetchedModels}
            isFetchingModels={wizard.isFetchingModels}
            fetchModelsError={wizard.fetchModelsError}
            onLoadLiveModels={wizard.loadLiveModels}
            isCustomModelMode={wizard.isCustomModelMode}
            onSetCustomModelMode={wizard.setIsCustomModelMode}
            configLoading={configLoading}
            isKeyEmpty={wizard.isKeyEmpty}
            parsedKeys={wizard.parsedKeys}
          />
        )}
      </div>

      <WizardFooter wizard={wizard} isBusy={isBusy} isSaving={configLoading} onClose={onClose} />
    </DialogShell>
  );
}
