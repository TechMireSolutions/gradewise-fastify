import { FaArrowLeft, FaArrowRight, FaSave } from "react-icons/fa";
import { Button, LoadingSpinner } from "@/components/ui/index.js";
import { LAST_STEP } from "../../hooks/useLlmWizard.js";

const BUTTON = "w-full sm:w-auto justify-center min-h-[44px]";
const PRIMARY = `${BUTTON} gap-2 shadow-md shadow-indigo-500/20`;

function getNextLabel({ currentStep, isKeyEmpty, hasExistingKeys }) {
  if (currentStep === 1) return "Continue to Provider";
  if (currentStep === 2) return "Continue to API Key";
  return isKeyEmpty && hasExistingKeys ? "Skip to Live Models" : "Continue to Live Models";
}

/** The wizard's Back or Cancel, and Continue or Save buttons. */
export default function WizardFooter({ wizard, isBusy, isSaving, onClose }) {
  const { currentStep, setCurrentStep, hasUsableKey } = wizard;

  return (
    <div className="sticky bottom-0 bg-input/95 backdrop-blur-md px-4 py-3 sm:px-6 sm:py-4 border-t border-border flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 z-20">
      <div className="w-full sm:w-auto">
        {currentStep > 1 ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setCurrentStep(currentStep - 1)}
            disabled={isBusy}
            className={`${BUTTON} gap-2`}
          >
            <FaArrowLeft className="w-3.5 h-3.5" />
            Back
          </Button>
        ) : (
          <Button type="button" variant="secondary" onClick={onClose} disabled={isBusy} className={BUTTON}>
            Cancel
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2 w-full sm:w-auto">
        {currentStep < LAST_STEP ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => setCurrentStep(currentStep + 1)}
            disabled={isBusy || (currentStep === 3 && !hasUsableKey)}
            className={PRIMARY}
          >
            <span>{getNextLabel(wizard)}</span>
            <FaArrowRight className="w-3.5 h-3.5" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            onClick={wizard.handleSubmit}
            disabled={isBusy || !wizard.selectedModel || !hasUsableKey}
            className={PRIMARY}
          >
            {isSaving ? (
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
  );
}
