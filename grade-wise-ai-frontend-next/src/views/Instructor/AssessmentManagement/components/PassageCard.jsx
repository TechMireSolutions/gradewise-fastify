import { FiArrowDown, FiArrowUp, FiTrash2 } from "react-icons/fi";
import { ActionMenu, FormFieldError } from "@/components/ui/index.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { computeAssessmentSummary } from "../utils/assessmentSummary.js";
import { namePassage } from "../utils/passages.js";
import AddBlockBar from "./AddBlockBar.jsx";
import BlockControl, { CONTROL_LOOK, CONTROL_TONES } from "./BlockControl.jsx";
import PassageFields from "./PassageFields.jsx";

/** One passage with the question blocks about it, which are its `children`. */
export default function PassageCard({ passage, index, blocks, isLast, canAddBlock, errors, hasPdfLink, pdfs, onChange, onBlur, onMove, onRemove, onAddBlock, disabled, children }) {
  const number = index + 1;
  const { totalQuestions, totalMarks } = computeAssessmentSummary({}, blocks);

  return (
    <section
      id={`passage-${index}`}
      tabIndex={-1}
      aria-labelledby={`passage-${index}-heading`}
      className={cn("@container space-y-5 rounded-lg border border-border p-3 sm:p-6", focusRing)}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <h3 id={`passage-${index}-heading`} dir="auto" className="break-words text-base font-semibold text-foreground">
            {namePassage(passage, index)}
          </h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            {totalQuestions} {totalQuestions === 1 ? "question" : "questions"} · {totalMarks} marks
          </p>
        </div>
        <div className="-me-2 -mt-2 @md:hidden">
          <ActionMenu
            label={`More actions for passage ${number}`}
            className={cn(CONTROL_LOOK, CONTROL_TONES.neutral)}
            disabled={disabled}
            items={[
              { key: "up", label: "Move up", icon: FiArrowUp, onSelect: () => onMove(index, -1), disabled: index === 0 },
              { key: "down", label: "Move down", icon: FiArrowDown, onSelect: () => onMove(index, 1), disabled: isLast },
              { key: "remove", label: "Remove", icon: FiTrash2, onSelect: () => onRemove(index), tone: "danger" },
            ]}
          />
        </div>
        <div className="flex shrink-0 items-center gap-1 @max-md:hidden">
          <BlockControl icon={FiArrowUp} label={`Move passage ${number} up`} title="Move up" onClick={() => onMove(index, -1)} disabled={disabled || index === 0} />
          <BlockControl icon={FiArrowDown} label={`Move passage ${number} down`} title="Move down" onClick={() => onMove(index, 1)} disabled={disabled || isLast} />
          <BlockControl
            icon={FiTrash2}
            label={`Remove passage ${number} and its questions`}
            title="Remove passage"
            tone={CONTROL_TONES.danger}
            onClick={() => onRemove(index)}
            disabled={disabled}
          />
        </div>
      </div>

      <PassageFields passage={passage} index={index} hasPdfLink={hasPdfLink} pdfs={pdfs} errors={errors} onChange={onChange} onBlur={onBlur} disabled={disabled} />

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-foreground">Questions about this passage</h4>
        <FormFieldError message={errors[`passage-${index}`]} />
        {children}
        <AddBlockBar label={`Add questions about passage ${number}`} canAdd={canAddBlock} onAdd={(type) => onAddBlock(type, passage.id)} disabled={disabled} />
      </div>
    </section>
  );
}
