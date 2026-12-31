import { useEffect, useRef } from "react";
import { FaCheckCircle, FaDownload } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";
import { downloadCsv } from "@/utils/exportCsv.js";
import { buildSkippedCsv, countStudents } from "@/utils/studentImport.js";
import InvitationsNote from "./InvitationsNote.jsx";
import TemporaryPasswords from "./TemporaryPasswords.jsx";

/** What the import did, and the passwords when there are any. */
export default function ImportResult({ studentImport }) {
  const { result, isSaved, markSaved, startOver, isForInstitute } = studentImport;
  const headingRef = useRef(null);
  useEffect(() => headingRef.current.focus(), []);

  const lines = [
    result.isEnrolling && `${countStudents(result.enrolled)} enrolled in the assessment.`,
    result.alreadyEnrolled > 0 && `${countStudents(result.alreadyEnrolled)} already enrolled.`,
    result.existing.length > 0 &&
      `${countStudents(result.existing.length)} already registered${isForInstitute ? " and now in the institute" : ""}. Their accounts were not changed.`,
    result.unavailable.length > 0 &&
      `${countStudents(result.unavailable.length)} left out: the address belongs to an account that cannot be a student here.`,
  ].filter(Boolean);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <FaCheckCircle className="mt-1 shrink-0 text-xl text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        <div>
          <h3 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-foreground outline-none">
            {countStudents(result.created)} registered
          </h3>
          <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      {result.credentials.length > 0 && (
        <TemporaryPasswords credentials={result.credentials} isSaved={isSaved} onSaved={markSaved} />
      )}
      {result.signInMethod === "invite" && <InvitationsNote count={result.created} later={result.invitationsLater} />}

      {result.skipped.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-input/50 p-4">
          <p className="text-sm text-foreground">{countStudents(result.skipped.length)} with a problem left out.</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => downloadCsv(buildSkippedCsv(result.skipped), "students_left_out.csv")}>
            <FaDownload aria-hidden="true" />
            Download those rows
          </Button>
        </div>
      )}

      <div className="flex justify-end">
        <Button type="button" variant="secondary" onClick={startOver}>
          Import another list
        </Button>
      </div>
    </div>
  );
}
