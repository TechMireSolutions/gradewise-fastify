import { FaFileImport, FaUserGraduate, FaUserPlus } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { CardListSkeleton, DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import PageCheckbox, { checkbox } from "@/components/enrollment/PageCheckbox.jsx";
import { Button, EmptyState, ErrorState, Pagination, SearchField, StatusBadge } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getClassLabel } from "@/utils/institutes.js";
import { SIGN_IN_STATUSES } from "@/utils/signInStatus.js";
import { countStudents } from "@/utils/studentImport.js";
import ClassSelect from "./ClassSelect.jsx";
import PersonRow from "./PersonRow.jsx";
import { getSignInName } from "@/utils/signInName.js";

function StudentRow({ student, isTicked, onToggle, canManage, onAct }) {
  const { name, email, rollNumber, classes, canReissue } = student;
  const reissueLabel = email ? "New link or password" : "New password";
  const status = SIGN_IN_STATUSES[student.signInStatus];
  return (
    <li>
      <PersonRow
        leading={
          canManage && (
            <label className="-m-3 flex cursor-pointer p-3">
              <input type="checkbox" checked={isTicked} onChange={() => onToggle(student)} aria-label={`Select ${name}`} className={checkbox} />
            </label>
          )
        }
        name={name}
        detail={getSignInName(student)}
        note={[rollNumber && `Roll number ${rollNumber}`, ...classes.map(getClassLabel)].filter(Boolean).join(" · ") || "No class yet"}
        badge={
          canManage &&
          status && (
            <StatusBadge size="sm" variant={status.variant}>
              {status.label}
            </StatusBadge>
          )
        }
      >
        {canManage && (
          <>
            {canReissue && (
              <Button type="button" size="sm" variant="secondary" onClick={() => onAct("reissue", student)} aria-label={`${reissueLabel} for ${name}`}>
                {reissueLabel}
              </Button>
            )}
            <Button type="button" size="sm" variant="secondary" onClick={() => onAct("roll", student)} aria-label={`Roll number of ${name}`}>
              Roll number
            </Button>
            <Button type="button" size="sm" variant="danger" onClick={() => onAct("remove", student)} aria-label={`Remove ${name} from the institute`}>
              Remove
            </Button>
          </>
        )}
      </PersonRow>
    </li>
  );
}

function NoStudents({ isFiltered, canManage }) {
  return (
    <EmptyState
      icon={FaUserGraduate}
      title={isFiltered ? "No matches" : "No students yet"}
      description={
        isFiltered
          ? "No students match your search and class."
          : canManage
            ? "Add students one at a time, or import a whole list from Excel."
            : "You see students here once you teach a class that has some, or the institute adds them."
      }
      className="border-0 shadow-none"
    />
  );
}

/** Search, class filter and pages of an institute's students, with ticks for its owner and admins. */
export default function InstituteStudentList({ institute, classes, classId, onClassChange, list, onImport, onAct }) {
  const { canManage } = institute;
  const { query, students, total, selection } = list;

  return (
    <DashboardSectionCard
      title="Students"
      subtitle={query.data && countStudents(total)}
      icon={FaUserGraduate}
      actions={
        canManage && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => onAct("add")}>
              <FaUserPlus aria-hidden="true" />
              Add student
            </Button>
            <Button type="button" variant="secondary" onClick={onImport}>
              <FaFileImport aria-hidden="true" />
              Import list
            </Button>
          </div>
        )
      }
      bodyClassName="p-0"
    >
      <div className="grid items-end gap-3 border-b border-border p-4 sm:p-6 md:grid-cols-[1fr_16rem]">
        <SearchField
          label="Search students by name, email or roll number"
          placeholder="Name, email or roll number..."
          value={list.searchText}
          onChange={(event) => list.changeSearch(event.target.value)}
          onClear={list.clearSearch}
        />
        <ClassSelect id="class-filter" label="Class" emptyLabel="All classes" classes={classes} value={classId} onChange={onClassChange} />
      </div>

      {query.isError ? (
        <ErrorState
          title="Could not load the students"
          message={getErrorMessage(query.error)}
          onRetry={query.refetch}
          retrying={query.isFetching}
          className="border-0 shadow-none"
        />
      ) : query.isPending ? (
        <CardListSkeleton count={4} className="p-6" />
      ) : students.length === 0 ? (
        <NoStudents isFiltered={list.isSearching || Boolean(classId)} canManage={canManage} />
      ) : (
        <div aria-busy={query.isFetching}>
          {canManage && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card-header px-4 py-2 sm:px-6">
              <PageCheckbox state={list.pageState} disabled={false} onChange={list.togglePage} />
              {selection.size > 0 && (
                <div role="group" aria-label="Selected students" className="flex flex-wrap items-center gap-2">
                  <p role="status" className="text-sm font-semibold tabular-nums text-foreground">
                    {selection.size} selected
                  </p>
                  <Button type="button" size="sm" variant="secondary" onClick={list.clearSelection}>
                    Clear
                  </Button>
                  {classId && (
                    <Button type="button" size="sm" variant="secondary" onClick={() => onAct("removeFromClass")}>
                      Take out of class
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={() => onAct("addToClass")}>
                    Put in a class
                  </Button>
                </div>
              )}
            </div>
          )}
          <ul aria-label="Students of the institute" className={cn("divide-y divide-border transition-opacity", query.isPlaceholderData && "opacity-60")}>
            {students.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                isTicked={selection.has(student.id)}
                onToggle={list.toggle}
                canManage={canManage}
                onAct={onAct}
              />
            ))}
          </ul>
          <Pagination
            label="Student list pages"
            page={list.page}
            pageSize={list.pageSize}
            total={total}
            onPageChange={list.setPage}
            disabled={query.isPlaceholderData}
          />
        </div>
      )}
    </DashboardSectionCard>
  );
}
