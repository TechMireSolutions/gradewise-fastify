"use client";

import { useState } from "react";
import { FaUserGraduate } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader, iconBadge } from "@/lib/ui.js";
import SelectedStudentsDialog from "./SelectedStudentsDialog.jsx";
import SelectionBar from "./SelectionBar.jsx";
import StudentFilters from "./StudentFilters.jsx";
import StudentPickerList from "./StudentPickerList.jsx";

/** Search, filter and tick students, then enroll them together. `picker` comes from `useStudentPicker`. */
export default function StudentPicker({ picker }) {
  const [isReviewing, setIsReviewing] = useState(false);
  const { total, isLoading, error } = picker;

  return (
    <section aria-labelledby="student-picker-title" className={cn(card, "@container shadow-xl")}>
      <div className={cn(cardHeader, "flex items-center gap-3")}>
        <div className={cn("p-2", iconBadge)}>
          <FaUserGraduate className="text-sm text-white" aria-hidden="true" />
        </div>
        <div>
          <h2 id="student-picker-title" className="text-xl font-bold text-foreground text-balance">
            Choose Students
          </h2>
          <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {isLoading || error ? "Every registered student" : `${total.toLocaleString("en-US")} ${total === 1 ? "match" : "matches"}`}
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
