"use client";

import { useState } from "react";
import { FaUserGraduate } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader } from "@/lib/ui.js";
import SelectedStudentsDialog from "./SelectedStudentsDialog.jsx";
import SelectionBar from "./SelectionBar.jsx";
import StudentFilters from "./StudentFilters.jsx";
import StudentPickerList from "./StudentPickerList.jsx";

/** Search, filter and tick students, then enroll them together. `picker` comes from `useStudentPicker`. */
export default function StudentPicker({ picker }) {
  const [isReviewing, setIsReviewing] = useState(false);
  const { total, isLoading, error } = picker;

  return (
    <section aria-labelledby="student-picker-title" className={cn(card, "@container")}>
      <div className={cn(cardHeader, "flex items-center gap-3")}>
        <FaUserGraduate className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 id="student-picker-title" className="text-lg font-semibold text-foreground text-balance">
            Choose Students
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
            {isLoading || error ? "Students you can enroll" : `${total.toLocaleString("en-US")} ${total === 1 ? "match" : "matches"}`}
          </p>
        </div>
      </div>

      <div className="border-b border-border p-4 sm:p-6">
        <StudentFilters picker={picker} />
      </div>

      <StudentPickerList picker={picker} />
      <SelectionBar picker={picker} onReview={() => setIsReviewing(true)} />
      <SelectedStudentsDialog
        isOpen={isReviewing}
        onClose={() => setIsReviewing(false)}
        selection={picker.selection}
        onRemove={picker.toggle}
      />
    </section>
  );
}
