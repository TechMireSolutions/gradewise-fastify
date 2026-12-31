import { useState } from "react";
import { Pagination } from "@/components/ui/index.js";
import { hasProblem } from "@/utils/studentImport.js";
import ImportRow from "./ImportRow.jsx";

const PAGE_SIZE = 25;

/** The rows of the list with their status, a page at a time. */
export default function ImportList({ studentImport }) {
  const { students, busy, isForInstitute, editStudent, removeStudent } = studentImport;
  const [isFiltered, setIsFiltered] = useState(false);
  const [page, setPage] = useState(1);
  /** The row being corrected stays in view even when it no longer has a problem. */
  const [editingKey, setEditingKey] = useState(null);

  const problems = students.filter(hasProblem).length;
  const isShowingProblems = isFiltered && (problems > 0 || editingKey !== null);
  const shown = isShowingProblems ? students.filter((student) => hasProblem(student) || student.key === editingKey) : students;
  const lastPage = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);

  return (
    <div>
      {problems > 0 && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border bg-card-header px-4 py-2 text-sm font-medium text-foreground sm:px-6">
          <input
            type="checkbox"
            checked={isFiltered}
            onChange={() => {
              setIsFiltered(!isFiltered);
              setPage(1);
            }}
            className="size-5 shrink-0 cursor-pointer accent-primary"
          />
          Show only rows with a problem ({problems})
        </label>
      )}
      <ul aria-label="Students on the list" className="divide-y divide-border">
        {shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((student) => (
          <ImportRow
            key={student.key}
            student={student}
            hasRollNumber={isForInstitute}
            disabled={busy !== null}
            isEditing={editingKey === student.key}
            onEdit={() => setEditingKey(student.key)}
            onClose={() => setEditingKey(null)}
            onSave={(changes) => {
              editStudent(student.key, changes);
              setEditingKey(null);
            }}
            onRemove={() => removeStudent(student.key)}
          />
        ))}
      </ul>
      <Pagination label="List pages" page={currentPage} pageSize={PAGE_SIZE} total={shown.length} onPageChange={setPage} />
    </div>
  );
}
