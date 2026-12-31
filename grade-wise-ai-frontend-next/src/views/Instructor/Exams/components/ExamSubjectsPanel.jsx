"use client";

import { useState } from "react";
import Link from "next/link";
import { FaClipboardList, FaLink, FaPlus } from "react-icons/fa";
import { btnSm, card } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";
import { removeSubjectApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { Button, EmptyState, Modal, StatusBadge } from "@/components/ui/index.js";
import { describeWindow } from "@/utils/formatDate.js";
import ExistingSubjectDialog from "./ExistingSubjectDialog.jsx";
import SubjectDialog from "./SubjectDialog.jsx";

function Subject({ subject, exam, onAct }) {
  const times = describeWindow({ opens_at: subject.opensAt, closes_at: subject.closesAt });
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 font-semibold text-foreground break-words">
            <bdi>{subject.title}</bdi>
          </h3>
          {!subject.isReady && <StatusBadge variant="warning">Not written yet</StatusBadge>}
        </div>
        <p className="mt-1 text-sm text-secondary-foreground">
          {exam.isShared && (
            <>
              <bdi>{subject.teacherName}</bdi>,{" "}
            </>
          )}
          {subject.passPercent == null ? "no pass mark" : `pass mark ${subject.passPercent}%`}
          {subject.isReady && `, ${subject.totalMarks} marks`}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{times ?? "No opening or closing time"}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!exam.isShared && !subject.isReady && exam.canManage ? (
          <Link href={`/instructor/assessments/${subject.id}/edit`} className={btnSm.primary} aria-label={`Write the questions of ${subject.title}`}>
            Write questions
          </Link>
        ) : (
          <Link href={`/instructor/assessments/${subject.id}`} className={btnSm.secondary} aria-label={`Open ${subject.title}`}>
            Open
          </Link>
        )}
        {exam.canManage && (
          <>
            <Button type="button" size="sm" variant="secondary" onClick={() => onAct("edit", subject)} aria-label={`Edit ${subject.title}`}>
              Edit
            </Button>
            <Button type="button" size="sm" variant="danger" onClick={() => onAct("remove", subject)} aria-label={`Remove ${subject.title}`}>
              Remove
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export default function ExamSubjectsPanel({ exam }) {
  const { isBusy, attempt } = useExamActions();
  /** `{ type, subject }`: "create", "existing", "edit" or "remove". */
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const { subjects } = exam;

  const addButtons = exam.canManage && (
    <div className="flex flex-wrap gap-3">
      <Button type="button" variant="secondary" onClick={() => setDialog({ type: "existing" })}>
        <FaLink aria-hidden="true" />
        Use an existing assessment
      </Button>
      <Button type="button" onClick={() => setDialog({ type: "create" })}>
        <FaPlus aria-hidden="true" />
        Add subject
      </Button>
    </div>
  );

  return (
    <>
      {subjects.length === 0 ? (
        <EmptyState
          icon={FaClipboardList}
          title="No subjects yet"
          description={
            exam.isShared
              ? "Give each subject to a teacher. The teacher then finds it on the dashboard and writes the questions."
              : "Each subject is one of your assessments, with its own time and pass mark."
          }
          action={addButtons}
        />
      ) : (
        <>
          {addButtons && <div className="mb-4 flex justify-end">{addButtons}</div>}
          <ul aria-label="Subjects" className={cn(card, "divide-y divide-border")}>
            {subjects.map((subject) => (
              <Subject key={subject.id} subject={subject} exam={exam} onAct={(type, target) => setDialog({ type, subject: target })} />
            ))}
          </ul>
        </>
      )}

      {(dialog?.type === "create" || dialog?.type === "edit") && <SubjectDialog exam={exam} subject={dialog.subject} onClose={close} />}
      {dialog?.type === "existing" && <ExistingSubjectDialog exam={exam} onClose={close} />}
      <Modal
        isOpen={dialog?.type === "remove"}
        onClose={close}
        onConfirm={() => attempt(removeSubjectApi(exam.id, dialog.subject.id), "Subject removed.")}
        loading={isBusy}
        type="warning"
        title={`Remove ${dialog?.subject?.title ?? "this subject"}?`}
        message={
          dialog?.subject?.isReady
            ? "It no longer counts for this exam. The assessment stays, with the results students already have."
            : "It has no questions yet, so it is deleted."
        }
        confirmText="Remove subject"
      />
    </>
  );
}
