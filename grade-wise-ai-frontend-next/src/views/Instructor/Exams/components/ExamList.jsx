"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FaLayerGroup, FaPlus } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { createExamApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { useExams } from "@/hooks/useExams.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { Button, EmptyState, ErrorState, FormDialog, StatusBadge } from "@/components/ui/index.js";
import { examSchema } from "@/schemas/examSchemas.js";
import { getReleaseBadge } from "@/utils/exams.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { EXAM_FIELDS } from "./examForm.js";

function ExamCard({ exam }) {
  const badge = getReleaseBadge(exam);
  const unwritten = exam.subjects.filter(({ isReady }) => !isReady).length;
  return (
    <li className={cn(card, "relative p-5 transition-colors duration-150 hover:border-primary/30")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold text-foreground break-words">
          {/* The link covers the whole card. */}
          <Link href={`/instructor/exams/${exam.id}`} className={cn("rounded-md after:absolute after:inset-0", focusRing)}>
            <bdi>{exam.title}</bdi>
          </Link>
        </h2>
        <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
      </div>
      <p className="mt-2 text-sm text-secondary-foreground text-pretty">
        {exam.subjects.length === 0 ? "No subjects yet" : <bdi>{exam.subjects.map(({ title }) => title).join(", ")}</bdi>}
      </p>
      {(unwritten > 0 || (exam.instituteId && exam.ownerName)) && (
        <p className="mt-1 text-sm text-muted-foreground">
          {[
            exam.instituteId && exam.ownerName && `By ${exam.ownerName}`,
            unwritten > 0 && `${unwritten} of ${exam.subjects.length} not written yet`,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
    </li>
  );
}

/** Exams with several subjects: an institute's, or without an `instituteId` the user's private ones. */
export default function ExamList({ instituteId = null, canCreate = true, emptyText }) {
  const router = useRouter();
  const { data: exams, isError, error, isFetching, refetch } = useExams(instituteId);
  const { save } = useExamActions();
  const [isCreating, setIsCreating] = useState(false);

  const createButton = canCreate && (
    <Button type="button" onClick={() => setIsCreating(true)}>
      <FaPlus aria-hidden="true" />
      Create exam
    </Button>
  );

  return (
    <>
      {isError && !exams ? (
        <ErrorState title="Could not load the exams" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
      ) : !exams ? (
        <CardListSkeleton count={2} />
      ) : exams.length === 0 ? (
        <EmptyState icon={FaLayerGroup} title="No exams yet" description={emptyText} action={createButton} />
      ) : (
        <>
          {createButton && <div className="mb-4 flex justify-end">{createButton}</div>}
          <ul className="grid gap-4 md:grid-cols-2">
            {exams.map((exam) => (
              <ExamCard key={exam.id} exam={exam} />
            ))}
          </ul>
        </>
      )}
      {isCreating && (
        <FormDialog
          title="Create exam"
          subtitle="Next you add its subjects and students."
          fields={EXAM_FIELDS}
          schema={examSchema}
          initialValues={{ title: "", releaseMode: "manual" }}
          submitLabel="Create exam"
          onSubmit={async (values) => {
            const exam = await save(createExamApi({ ...values, ...(instituteId && { instituteId }) }));
            router.push(`/instructor/exams/${exam.id}`);
          }}
          onClose={() => setIsCreating(false)}
        />
      )}
    </>
  );
}
