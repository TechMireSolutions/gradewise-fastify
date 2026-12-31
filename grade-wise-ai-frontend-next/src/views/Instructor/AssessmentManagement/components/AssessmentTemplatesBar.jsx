"use client";

import { cn } from "@/lib/cn.js";
import { btnSm, card, focusRing, iconBadge } from "@/lib/ui.js";
import { FiLayout, FiRotateCcw } from "react-icons/fi";
import { ASSESSMENT_PRESETS } from "../utils/assessmentPresets.js";
import DraftStatus from "./DraftStatus.jsx";
import MyTemplates from "./MyTemplates.jsx";
import TemplateCard from "./TemplateCard.jsx";

/** Templates to start from, and the state of the draft. Applying one can be undone. */
export default function AssessmentTemplatesBar({ activeId = null, draft, canReset, onApply, onReset, disabled = false }) {
  return (
    <section
      id="templates"
      tabIndex={-1}
      aria-label="Quick-start templates"
      className={cn(card, "@container", "shadow-xl overflow-hidden")}
    >
      <div className="px-6 py-4 border-b border-border bg-input flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-xl", iconBadge)}>
            <FiLayout className="text-white text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground text-balance">Quick-Start Templates</h2>
            <p className="text-xs text-muted-foreground text-pretty">
              Start from a set of question blocks and change anything below
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:justify-end sm:self-auto">
          <DraftStatus draft={draft} />
          {canReset && (
            <button type="button" onClick={onReset} disabled={disabled} className={cn(btnSm.secondary, focusRing)}>
              <FiRotateCcw className="text-sm" aria-hidden="true" />
              Reset form
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-6">
        <div className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-4 gap-3">
          {ASSESSMENT_PRESETS.map(({ id, label, description, starterPrompt, maxAttempts, blocks }) => (
            <TemplateCard
              key={id}
              label={label}
              description={description}
              blocks={blocks}
              isActive={activeId === id}
              onApply={() => onApply({ id, label, prompt: starterPrompt, maxAttempts, blocks })}
              disabled={disabled}
            />
          ))}
        </div>
        <MyTemplates activeId={activeId} onApply={onApply} disabled={disabled} />
      </div>
    </section>
  );
}
