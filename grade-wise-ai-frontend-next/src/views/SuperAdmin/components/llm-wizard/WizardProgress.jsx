import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { FaCheck, FaFileAlt, FaKey, FaMicrochip, FaServer } from "react-icons/fa";

const STEPS = [
  { step: 1, label: "Purpose", Icon: FaFileAlt },
  { step: 2, label: "Provider", Icon: FaServer },
  { step: 3, label: "API Key", Icon: FaKey },
  { step: 4, label: "Model", Icon: FaMicrochip },
];

/** The wizard's step tracker. Finished steps can be clicked to go back. */
export default function WizardProgress({ currentStep, onGoToStep }) {
  return (
    <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-border bg-surface-elevated/40">
      <nav aria-label="Add LLM Progress" className="flex items-center justify-between max-w-2xl mx-auto">
        {STEPS.map(({ step, label, Icon }, idx) => {
          const isPassed = currentStep > step;
          const isCurrent = currentStep === step;

          return (
            <div key={step} className="flex items-center flex-1 last:flex-none">
              <button
                type="button"
                onClick={() => isPassed && onGoToStep(step)}
                disabled={!isPassed}
                className={cn(
                  "min-h-11 min-w-11 justify-center rounded-xl flex items-center gap-2 text-start transition duration-200 group cursor-pointer",
                  !isPassed && "cursor-default opacity-85",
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
  );
}
