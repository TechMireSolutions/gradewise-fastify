import { FiAlertTriangle, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { findQuestionType, getFixedSize } from "@/config/questionTypes/index.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { getPageRangeWarning } from "../utils/assessmentValidation.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";
import BlockAiOptions from "./BlockAiOptions.jsx";
import BlockMarkingFields from "./BlockMarkingFields.jsx";
import BlockSettingsFields from "./BlockSettingsFields.jsx";
import BlockTypeFields from "./BlockTypeFields.jsx";

/** What is found under the button, in a few words. */
function nameOptions(block) {
  const { size } = getTypeMeta(block.questionType);
  const settings = findQuestionType(block.questionType)?.settings ?? [];
  return [!getFixedSize(block) && size?.label, ...settings.map(({ label }) => label), "Marking", "Difficulty", "AI instructions"].filter(Boolean).join(" · ");
}

/** What a block can do without: its usual values are good. `canClose` is false while one of them has an error. */
export default function BlockMoreOptions({ block, index, isOpen, canClose, onToggle, markingChoice, markingChoices, hasPdfLink, pdfs, ...fieldProps }) {
  const shared = { ...fieldProps, block, index };
  const panelId = `more-options-${index}`;
  const Chevron = isOpen ? FiChevronUp : FiChevronDown;
  // While the options are closed, nothing else would tell about these.
  const notice = markingChoice.isOutdated ? "Its marking set has changed" : getPageRangeWarning(block, pdfs);

  return (
    <div className="border-t border-border/50 pt-2">
      <button
        type="button"
        aria-label={`More options for question block ${index + 1}`}
        aria-describedby={isOpen ? undefined : `${panelId}-hint`}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        title={canClose ? undefined : "Fix the error to close the options"}
        onClick={onToggle}
        disabled={!canClose}
        className={cn("flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg text-start disabled:cursor-not-allowed", focusRing)}
      >
        <Chevron className="shrink-0 text-base text-primary" aria-hidden="true" />
        <span className="shrink-0 text-sm font-medium text-primary">More options</span>
        {!isOpen && (
          <span id={`${panelId}-hint`} className="min-w-0 text-xs text-pretty">
            {notice ? (
              <span className="inline-flex items-start gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                <FiAlertTriangle className="mt-0.5 shrink-0" aria-hidden="true" />
                {notice}
              </span>
            ) : (
              <span className="text-muted-foreground">{nameOptions(block)}</span>
            )}
          </span>
        )}
      </button>

      {isOpen && (
        <div id={panelId} className="space-y-4 pt-3">
          <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
            <BlockTypeFields {...shared} />
          </div>
          <BlockSettingsFields {...shared} />
          <BlockMarkingFields {...shared} choices={markingChoices} />
          <BlockAiOptions {...shared} hasPdfLink={hasPdfLink} pdfs={pdfs} />
        </div>
      )}
    </div>
  );
}
