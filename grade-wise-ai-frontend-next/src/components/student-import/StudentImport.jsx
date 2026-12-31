"use client";

import { FaFileImport } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, cardHeader, iconBadge } from "@/lib/ui.js";
import AddListStep from "./AddListStep.jsx";
import CheckListStep from "./CheckListStep.jsx";
import ImportResult from "./ImportResult.jsx";
import UnsavedPasswordsModal from "./UnsavedPasswordsModal.jsx";

const STEPS = { add: "Step 1 of 3: add the list", check: "Step 2 of 3: check the list", result: "Step 3 of 3: result" };

/**
 * Registers many students from a file or pasted rows. `studentImport` comes from
 * `useStudentImport`; `children` are extra choices shown before the Import button.
 */
export default function StudentImport({ studentImport, children }) {
  const { step } = studentImport;
  return (
    <section aria-labelledby="student-import-title" className={cn(card, "@container shadow-xl")}>
      <div className={cn(cardHeader, "flex items-center gap-3")}>
        <div className={cn("p-2", iconBadge)}>
          <FaFileImport className="text-sm text-white" aria-hidden="true" />
        </div>
        <div>
          <h2 id="student-import-title" className="text-xl font-bold text-foreground text-balance">
            Import a List of Students
          </h2>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {STEPS[step]}
          </p>
        </div>
      </div>

      {step === "add" && <AddListStep studentImport={studentImport} />}
      {step === "check" && <CheckListStep studentImport={studentImport}>{children}</CheckListStep>}
      {step === "result" && <ImportResult studentImport={studentImport} />}
      <UnsavedPasswordsModal changes={studentImport.leaving} />
    </section>
  );
}
