import { FaTimes } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing, statusTone } from "@/lib/ui.js";
import { Button } from "@/components/ui/index.js";

/** What the last action of a `useStudentPicker` did, with Undo after enrolling. */
export default function EnrollmentNotice({ picker }) {
  const { tone, message, undoIds = [] } = picker.notice;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg border py-2 ps-4 pe-2 text-sm font-medium", statusTone[tone])}
    >
      <p className="min-w-0 flex-1">{message}</p>
      <div className="flex items-center gap-2">
        {undoIds.length > 0 && (
          <Button type="button" size="sm" variant="secondary" onClick={picker.undo} disabled={picker.busy !== null}>
            Undo
          </Button>
        )}
        <button
          type="button"
          onClick={picker.dismissNotice}
          aria-label="Dismiss message"
          className={cn("flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-elevated", focusRing)}
        >
          <FaTimes aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
