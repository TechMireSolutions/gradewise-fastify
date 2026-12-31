import { useEffect, useRef } from "react";
import { FaUserGraduate } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { tableRowHover } from "@/lib/ui.js";
import { Button, EmptyState, ErrorState, Pagination, StatusBadge } from "@/components/ui/index.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { formatDate } from "@/utils/formatDate.js";
import { getOptionLabel, SOURCE_OPTIONS } from "@/utils/studentFilters.js";
import { MAX_SELECTED } from "@/utils/studentSelection.js";
import { PAGE_SIZE } from "./hooks/useStudentPicker.js";

const checkbox = "size-5 shrink-0 cursor-pointer accent-indigo-600 disabled:cursor-not-allowed";
const columns = "@3xl:grid @3xl:grid-cols-[minmax(0,1fr)_13rem_7rem] @3xl:items-center @3xl:gap-4";

function PageCheckbox({ state, disabled, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    // A half-ticked box can only be set from code.
    ref.current.indeterminate = state === "some";
  }, [state]);
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-4 text-sm font-medium text-foreground">
      <input ref={ref} type="checkbox" checked={state === "all"} disabled={disabled} onChange={() => onChange(state !== "all")} className={checkbox} />
      Select this page
    </label>
  );
}

function StudentRow({ student, isSelected, disabled, onToggle }) {
  const { name, email, source, createdAt, isEnrolled } = student;
  return (
    <li>
      <label
        className={cn(
          "flex min-h-14 items-center gap-4 px-4 py-3 sm:px-6",
          isEnrolled ? "cursor-default" : cn("cursor-pointer", tableRowHover),
          isSelected && "bg-indigo-500/10"
        )}
      >
        <input
          type="checkbox"
          checked={isSelected}
          disabled={isEnrolled || disabled}
          onChange={() => onToggle(student)}
          aria-label={`${name}, ${email}${isEnrolled ? ", already enrolled" : ""}`}
          className={checkbox}
        />
        <span className={cn("min-w-0 flex-1", columns)}>
          <span className="block min-w-0">
            <span className="flex items-center gap-2">
              <bdi className="truncate text-sm font-semibold text-foreground">{name}</bdi>
              {isEnrolled && (
                <StatusBadge size="sm" variant="success">
                  Enrolled
                </StatusBadge>
              )}
            </span>
            <span className="block truncate text-sm text-muted-foreground">{email}</span>
          </span>
          <span className="block text-xs text-muted-foreground @3xl:text-sm">{getOptionLabel(SOURCE_OPTIONS, source)}</span>
          <span className="block text-xs tabular-nums text-muted-foreground @3xl:text-end @3xl:text-sm">
            <span className="@3xl:sr-only">Registered </span>
            {formatDate(createdAt)}
          </span>
        </span>
      </label>
    </li>
  );
}

function NoStudents({ picker }) {
  if (picker.activeFilters.length > 0) {
    return (
      <EmptyState
        icon={FaUserGraduate}
        title="No matches"
        description="No students match your search and filters."
        action={
          <Button type="button" variant="secondary" onClick={picker.clearFilters}>
            Clear filters
          </Button>
        }
        className="border-0 shadow-none"
      />
    );
  }
  return (
    <EmptyState
      icon={FaUserGraduate}
      title="No students to enroll"
      description="Every registered student is already enrolled, or none has registered yet. You can register a new one."
      className="border-0 shadow-none"
    />
  );
}

/** The students of a `useStudentPicker` list, with a checkbox each. */
export default function StudentPickerList({ picker }) {
  const { students, selection, selectable, pageState, busy } = picker;
  if (picker.error) {
    return (
      <ErrorState title="Could not load students" message={picker.error} onRetry={picker.retry} retrying={picker.isUpdating} className="border-0 shadow-none" />
    );
  }
  if (picker.isLoading) return <CardListSkeleton count={5} className="p-6" />;
  if (students.length === 0) return <NoStudents picker={picker} />;

  const selectableHere = students.filter((student) => !student.isEnrolled).length;
  const isBusy = busy !== null;

  return (
    <div aria-busy={picker.isUpdating}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-card-header px-4 py-2 sm:px-6">
        <PageCheckbox state={pageState} disabled={selectableHere === 0 || isBusy} onChange={picker.togglePage} />
        {selectable > selectableHere &&
          (selectable <= MAX_SELECTED ? (
            <Button type="button" size="sm" variant="secondary" onClick={picker.selectAll} loading={busy === "select"} disabled={isBusy}>
              Select all {selectable.toLocaleString("en-US")} that match
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Filter to {MAX_SELECTED.toLocaleString("en-US")} students or fewer to select them all.
            </p>
          ))}
      </div>
      <ul aria-label="Students" className={cn("divide-y divide-border transition-opacity", picker.isUpdating && "opacity-60")}>
        {students.map((student) => (
          <StudentRow key={student.id} student={student} isSelected={selection.has(student.id)} disabled={isBusy} onToggle={picker.toggle} />
        ))}
      </ul>
      <Pagination
        label="Student list pages"
        page={picker.page}
        pageSize={PAGE_SIZE}
        total={picker.total}
        onPageChange={picker.setPage}
        disabled={picker.isUpdating}
      />
    </div>
  );
}
