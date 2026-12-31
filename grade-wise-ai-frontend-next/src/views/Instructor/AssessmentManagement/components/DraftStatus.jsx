import { useState } from "react";
import { FiAlertTriangle, FiCheck, FiCloud } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { Button, Modal } from "@/components/ui/index.js";
import { formatDateTime } from "@/utils/formatDate.js";

/** Whether the unfinished assessment is in the account. `draft` comes from `useAssessmentDraft`. */
function describe({ status, message, isRetrying, restoredFrom }) {
  switch (status) {
    case "loading":
      return { icon: FiCloud, text: "Looking for your draft…" };
    case "load_failed":
      return { icon: FiAlertTriangle, text: `Your saved draft could not be loaded. ${message}`, isProblem: true, action: "reload" };
    case "saving":
      return { icon: FiCloud, text: "Not saved yet…" };
    case "saved":
      return { icon: FiCheck, text: restoredFrom ? `Draft from ${formatDateTime(restoredFrom)} · saved` : "Draft saved" };
    case "failed":
      return { icon: FiAlertTriangle, text: `Draft not saved. ${message}${isRetrying ? " Trying again shortly." : ""}`, isProblem: true };
    case "conflict":
      return { icon: FiAlertTriangle, text: "Draft not saved. It was changed on another computer or tab.", isProblem: true, action: "choose" };
    default:
      return { icon: FiCloud, text: "Your draft is saved to your account as you type" };
  }
}

/** Asks which of two drafts to keep. */
function DraftConflictModal({ draft, isOpen, onClose }) {
  const { otherDraft } = draft;
  const title = otherDraft?.content?.formState?.title?.trim();
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      type="warning"
      title="Which draft do you want to keep?"
      message={
        otherDraft &&
        `Your account has another draft${title ? `, “${title}”` : ""}, changed ${formatDateTime(otherDraft.updatedAt)} on another computer or tab. Only one can be kept.`
      }
      actions={
        <>
          <Button type="button" variant="secondary" onClick={draft.takeOther}>
            Use the other draft
          </Button>
          <Button type="button" variant="primary" onClick={draft.keepMine}>
            Keep what is here
          </Button>
        </>
      }
    />
  );
}

export default function DraftStatus({ draft }) {
  const [isAskingLater, setIsAskingLater] = useState(false);
  const { icon: Icon, text, isProblem, action } = describe(draft);
  const hasConflict = Boolean(draft.otherDraft);
  if (!hasConflict && isAskingLater) setIsAskingLater(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role={isProblem ? "alert" : undefined}
        className={cn(
          "flex items-start gap-1.5 text-xs font-medium text-pretty",
          isProblem ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"
        )}
      >
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {text}
      </p>
      {action && (
        <button
          type="button"
          onClick={() => (action === "reload" ? draft.reload() : setIsAskingLater(false))}
          className={cn(btnSm.secondary, focusRing)}
        >
          {action === "reload" ? "Try again" : "Choose a draft"}
        </button>
      )}
      <DraftConflictModal draft={draft} isOpen={hasConflict && !isAskingLater} onClose={() => setIsAskingLater(true)} />
    </div>
  );
}
