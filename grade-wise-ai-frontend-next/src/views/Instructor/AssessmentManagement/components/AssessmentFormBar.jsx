import { useState } from "react";
import { FiAlertCircle, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { Button } from "@/components/ui/index.js";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import FormErrorSummary from "./FormErrorSummary.jsx";
import UndoNotice from "./UndoNotice.jsx";

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

/** A button's words, of which a phone shows only the first. Screen readers read them all. */
function ShortenedLabel({ children }) {
  const [first, ...others] = children.split(" ");
  return (
    <span className="relative">
      {first}
      <span className="sr-only sm:not-sr-only"> {others.join(" ")}</span>
    </span>
  );
}

const READINESS_NAMES = { title: "title", source: "source", blocks: "questions" };

/** The parts that are still empty, in words. */
const listMissing = (readiness) =>
  Object.keys(READINESS_NAMES)
    .filter((part) => !readiness[part])
    .map((part) => READINESS_NAMES[part])
    .join(", ");

/**
 * The totals, what stops the form from being saved, and the button that saves it. Stays in view at the bottom of
 * the screen, which on a phone has no other navigation there. `status` is shown under the totals.
 */
export default function AssessmentFormBar({ summary, errors, hasSubmitted, status, undo, isProcessing, submitIcon, submitLabel, submittingLabel }) {
  const [isListOpen, setIsListOpen] = useState(false);
  const errorCount = hasSubmitted ? Object.keys(errors).length : 0;
  if (isListOpen && errorCount === 0) setIsListOpen(false);
  // After a try to save, the issues say it better.
  const missing = hasSubmitted ? "" : listMissing(summary.readiness);
  const Chevron = isListOpen ? FiChevronDown : FiChevronUp;

  return (
    <div className="sticky bottom-0 z-30 -mx-4 sm:bottom-4 sm:mx-0">
      <UndoNotice undo={undo} />
      <div
        role="group"
        aria-label="Totals and saving"
        className="border-t border-border-strong bg-card px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:rounded-xl sm:border sm:pb-2.5"
      >
        {isListOpen && (
          <div id="form-errors" className="mb-2.5 max-h-[40dvh] overflow-y-auto overscroll-contain border-b border-border pb-2.5">
            <FormErrorSummary errors={errors} onSelect={() => setIsListOpen(false)} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-2 sm:gap-x-4">
          {/* A problem with the draft takes the whole line on a phone, so that it can be read. */}
          <div className="min-w-0 flex-1 basis-20 max-sm:has-[[role=alert]]:basis-full">
            <p className="text-sm font-semibold tabular-nums text-foreground text-pretty">
              <span className="sm:hidden">{count(summary.totalQuestions, "Q", "Qs")}</span>
              <span className="hidden sm:inline">{count(summary.totalQuestions, "question", "questions")}</span> · {count(summary.totalMarks, "mark", "marks")} · {summary.formattedDuration}
            </p>
            <div className="flex flex-wrap items-center gap-x-3">
              {status}
              {missing && <p className="text-xs font-medium text-muted-foreground max-sm:hidden">Still needed: {missing}</p>}
            </div>
          </div>
          {/* Without issues this takes no room, but is there to announce them. */}
          <div role="alert" className={errorCount > 0 ? undefined : "absolute"}>
            {errorCount > 0 && (
              <button
                type="button"
                aria-expanded={isListOpen}
                aria-controls={isListOpen ? "form-errors" : undefined}
                onClick={() => setIsListOpen((prev) => !prev)}
                className={cn(btnSm.danger, focusRing)}
              >
                <FiAlertCircle className="shrink-0 max-sm:hidden" aria-hidden="true" />
                <span className="relative">
                  {count(errorCount, "issue", "issues")}
                  <span className="sr-only sm:not-sr-only"> to fix</span>
                </span>
                <Chevron className="shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
          <Button type="submit" variant="primary" disabled={isProcessing}>
            {/* The words need the room on a phone. */}
            <span className="hidden sm:contents">{submitIcon}</span>
            <ShortenedLabel>{isProcessing ? submittingLabel : submitLabel}</ShortenedLabel>
          </Button>
        </div>
      </div>
    </div>
  );
}
