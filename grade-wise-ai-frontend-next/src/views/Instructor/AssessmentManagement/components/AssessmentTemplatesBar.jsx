"use client";

import { useState } from "react";
import UnsavedChangesModal from "@/components/assessments/UnsavedChangesModal.jsx";
import { cn } from "@/lib/cn.js";
import { btnSm, card, focusRing, iconBadge } from "@/lib/ui.js";
import { StatusBadge } from "@/components/ui/index.js";
import { FiLayout, FiRotateCcw, FiCheck } from "react-icons/fi";
import { ASSESSMENT_PRESETS, computeAssessmentSummary } from "../utils/assessmentBuilderUtils.js";

export default function AssessmentTemplatesBar({
  activePreset = null,
  /** Whether a template would replace something the instructor wrote. */
  asksFirst = false,
  draftRestored = false,
  onApplyPreset,
  onResetForm,
  disabled = false,
}) {
  const [waitingPreset, setWaitingPreset] = useState(null);
  const stay = () => setWaitingPreset(null);

  return (
    <section
      aria-label="Quick-start templates"
      className={cn(card, "@container", "shadow-xl overflow-hidden")}
    >
      <div className="px-6 py-4 border-b border-border bg-input flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-xl", iconBadge)}>
            <FiLayout className="text-white text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground text-balance">
              Quick-Start Templates
            </h2>
            <p className="text-xs text-muted-foreground text-pretty">
              Start from a balanced question blueprint and customize anything below
            </p>
          </div>
        </div>

        {draftRestored && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <StatusBadge variant="info">Draft restored</StatusBadge>
            <button
              type="button"
              onClick={onResetForm}
              disabled={disabled}
              className={cn(
                btnSm.secondary,
                focusRing
              )}
            >
              <FiRotateCcw className="text-sm" aria-hidden="true" />
              Reset form
            </button>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-4 gap-3">
          {ASSESSMENT_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            const { totalQuestions, formattedDuration } = computeAssessmentSummary({}, preset.blocks);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => (asksFirst ? setWaitingPreset(preset.id) : onApplyPreset(preset.id))}
                disabled={disabled}
                className={cn(
                  "min-h-11 w-full text-start rounded-xl border p-4 transition duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                  isActive
                    ? "border-indigo-500 bg-indigo-500/10 text-foreground shadow-sm"
                    : "border-border bg-input hover:border-indigo-500/40 hover:bg-indigo-500/5 text-foreground",
                  focusRing
                )}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="font-bold text-sm text-foreground text-balance">
                    {preset.label}
                  </span>
                  {isActive && (
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white">
                      <FiCheck className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-2.5 text-pretty">
                  {preset.description}
                </p>
                <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  {totalQuestions} Qs · {formattedDuration}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <UnsavedChangesModal
        changes={{
          isAsking: waitingPreset !== null,
          stay,
          leave: () => {
            onApplyPreset(waitingPreset);
            stay();
          },
        }}
        title="Replace your question blocks?"
        message="This template replaces all question blocks, including the AI instructions you wrote in them."
        leaveLabel="Replace blocks"
        stayLabel="Keep my blocks"
      />
    </section>
  );
}
