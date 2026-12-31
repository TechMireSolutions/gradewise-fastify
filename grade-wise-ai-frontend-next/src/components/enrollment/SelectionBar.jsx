import { FaUserPlus } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";
import EnrollmentNotice from "./EnrollmentNotice.jsx";

/**
 * The ticked students' actions and the result of the last one. Stays in view at the bottom of
 * the screen, above the phone navigation.
 */
export default function SelectionBar({ picker, onReview }) {
  const count = picker.selection.size;
  const isBusy = picker.busy !== null;
  const label = `${count.toLocaleString("en-US")} ${count === 1 ? "student" : "students"}`;

  return (
    <>
      <p role="status" className="sr-only">
        {count > 0 ? `${label} selected` : "No students selected"}
      </p>
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-30 mx-3 space-y-2 pb-3 sm:mx-4 lg:bottom-2">
        {picker.notice && (
          <div className="rounded-xl bg-background shadow-2xl">
            <EnrollmentNotice picker={picker} />
          </div>
        )}
        {count > 0 && (
          <div
            role="group"
            aria-label="Selected students"
            className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-500/40 bg-background p-3 shadow-2xl"
          >
            <p className="me-auto text-sm font-semibold tabular-nums text-foreground">{count.toLocaleString("en-US")} selected</p>
            <Button type="button" size="sm" variant="secondary" onClick={onReview} disabled={isBusy}>
              Review
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={picker.clearSelection} disabled={isBusy}>
              Clear
            </Button>
            <Button type="button" size="sm" onClick={picker.enroll} loading={picker.busy === "enroll"} disabled={isBusy} className="w-full @md:w-auto">
              <FaUserPlus aria-hidden="true" />
              Enroll {label}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
