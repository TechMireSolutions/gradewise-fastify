import { FaTimes, FaUsers } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { Button, DialogShell } from "@/components/ui/index.js";
import { getSignInName } from "@/utils/signInName.js";

/** Everyone ticked so far, on any page, so that a wrong one can be taken out. */
export default function SelectedStudentsDialog({ isOpen, onClose, selection, onRemove }) {
  const students = [...selection.values()];
  return (
    <DialogShell
      isOpen={isOpen}
      onClose={onClose}
      title="Selected students"
      subtitle={`${students.length} selected. Nobody is enrolled until you choose Enroll.`}
      icon={<FaUsers aria-hidden="true" />}
    >
      <div className="space-y-4 p-4 sm:p-6">
        {students.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No students selected.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {students.map((student) => (
              <li key={student.id} className="flex items-center justify-between gap-3 py-2 ps-4 pe-2 [content-visibility:auto] [contain-intrinsic-size:1px_61px]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    <bdi>{student.name}</bdi>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{getSignInName(student)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(student)}
                  aria-label={`Remove ${student.name} from the selection`}
                  className={cn(
                    "flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-elevated hover:text-foreground",
                    focusRing
                  )}
                >
                  <FaTimes aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </DialogShell>
  );
}
