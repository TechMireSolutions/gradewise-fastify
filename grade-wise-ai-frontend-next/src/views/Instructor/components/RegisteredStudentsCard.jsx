import { useState } from "react";
import { FaKey, FaSyncAlt } from "react-icons/fa";
import { Button, StatusBadge } from "@/components/ui/index.js";
import ReissueDialog from "@/components/student-import/ReissueDialog.jsx";
import StudentListCard from "./StudentListCard.jsx";

const STATUSES = {
  invite_waiting: { label: "Email waiting to be sent", variant: "warning" },
  invited: { label: "Invited", variant: "info" },
  temporary_password: { label: "Temporary password", variant: "info" },
};

/** Registered students, with who has not signed in yet and a way to give them a new link or password. */
export default function RegisteredStudentsCard({ students, isLoading, error, onReload }) {
  const [isFiltered, setIsFiltered] = useState(false);
  const [reissuing, setReissuing] = useState(null);
  const waiting = students.filter((student) => STATUSES[student.signInStatus]);
  const renewable = waiting.filter((student) => student.canReissue);
  const isShowingWaiting = isFiltered && waiting.length > 0;

  const renderExtra = (student) => {
    const status = STATUSES[student.signInStatus];
    if (!status) return null;
    return (
      <>
        <StatusBadge size="sm" variant={status.variant}>
          {status.label}
        </StatusBadge>
        {student.canReissue && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setReissuing([student])}
            aria-label={`New link or password for ${student.name}`}
          >
            <FaKey aria-hidden="true" />
            New link or password
          </Button>
        )}
      </>
    );
  };

  return (
    <>
      <StudentListCard
        title="Registered Students"
        countLabel="Registered"
        students={isShowingWaiting ? waiting : students}
        dateKey="createdAt"
        error={error}
        onRetry={onReload}
        renderExtra={renderExtra}
        message={
          isLoading && students.length === 0
            ? "Loading registered students..."
            : students.length === 0 && "No registered students yet."
        }
      >
        {waiting.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={isFiltered}
                onChange={() => setIsFiltered(!isFiltered)}
                className="size-5 shrink-0 cursor-pointer accent-indigo-600"
              />
              Show only students who have not signed in yet ({waiting.length})
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={onReload} loading={isLoading}>
                {!isLoading && <FaSyncAlt aria-hidden="true" />}
                Refresh
              </Button>
              {renewable.length > 1 && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setReissuing(renewable)}>
                  <FaKey aria-hidden="true" />
                  Renew all {renewable.length}
                </Button>
              )}
            </div>
          </div>
        )}
      </StudentListCard>
      {reissuing && <ReissueDialog students={reissuing} onClose={() => setReissuing(null)} onReissued={onReload} />}
    </>
  );
}
