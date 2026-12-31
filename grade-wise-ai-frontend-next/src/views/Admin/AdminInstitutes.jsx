"use client";

import { useState } from "react";
import Link from "next/link";
import { FaPlus, FaTrash, FaUniversity } from "react-icons/fa";
import { createInstituteApi, deleteInstituteApi } from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import { useAllInstitutes } from "@/hooks/useInstitutes.js";
import { cn } from "@/lib/cn.js";
import { btnSm, card, focusRing, page, pageInner } from "@/lib/ui.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button, EmptyState, ErrorState, FormDialog, Modal } from "@/components/ui/index.js";
import { createInstituteSchema } from "@/schemas/instituteSchemas.js";
import { formatDate } from "@/utils/formatDate.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { countStudents } from "@/utils/studentImport.js";

const FIELDS = [
  { name: "name", label: "Institute name", placeholder: "e.g., City Grammar School", dir: "auto", autoFocus: true },
  {
    name: "code",
    label: "Short code",
    placeholder: "e.g., CITY",
    hint: "2 to 10 letters and digits. It identifies the institute and cannot be changed later.",
  },
  { name: "ownerName", label: "Owner's full name", dir: "auto" },
  {
    name: "ownerEmail",
    label: "Owner's email address",
    type: "email",
    hint: "The owner gets a link by email to join, then adds the staff and students.",
  },
];
const EMPTY = { name: "", code: "", ownerName: "", ownerEmail: "" };

const countOf = (count, one, many) => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

function InstituteCard({ institute, onDelete }) {
  const { id, name, code, createdAt, owners, teachers, students, assessments } = institute;
  const canDelete = students === 0 && assessments === 0;
  return (
    <li className={cn(card, "flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6")}>
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="text-lg font-semibold text-foreground">
          <bdi className="break-words">{name}</bdi>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Code {code}, created {formatDate(createdAt)}
        </p>
        <p className="mt-2 text-sm text-secondary-foreground">
          {owners.length > 0 ? `Owner: ${owners.join(", ")}` : "The owner has not joined yet"}
        </p>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
          {[countOf(teachers, "teacher", "teachers"), countStudents(students), countOf(assessments, "assessment", "assessments")].join(", ")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/instructor/institutes/${id}?tab=staff`} className={cn(btnSm.secondary, focusRing)} aria-label={`Open ${name}`}>
          Open
        </Link>
        {canDelete && (
          <Button type="button" size="sm" variant="danger" onClick={() => onDelete(institute)} aria-label={`Delete ${name}`}>
            <FaTrash aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>
    </li>
  );
}

/** Every institute on the platform. Site admins create them and name the first owner. */
export default function AdminInstitutes() {
  const { institutes, isPending, isError, error, isFetching, refetch } = useAllInstitutes();
  const { isBusy, save, attempt } = useInstituteActions();
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const createButton = (
    <Button type="button" onClick={() => setIsCreating(true)}>
      <FaPlus aria-hidden="true" />
      Create institute
    </Button>
  );

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <PageHeader title="Institutes" description="Schools and centres with their own teachers, students and AI key.">
          {createButton}
        </PageHeader>

        {isError ? (
          <ErrorState title="Could not load the institutes" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
        ) : isPending ? (
          <CardListSkeleton count={3} />
        ) : institutes.length === 0 ? (
          <EmptyState
            icon={FaUniversity}
            title="No institutes yet"
            description="Create one for a school or centre. Its owner then invites the staff and adds the students."
            action={createButton}
          />
        ) : (
          <ul className="space-y-4">
            {institutes.map((institute) => (
              <InstituteCard key={institute.id} institute={institute} onDelete={setDeleting} />
            ))}
          </ul>
        )}
      </MainLandmark>

      {isCreating && (
        <FormDialog
          title="Create institute"
          icon={<FaUniversity aria-hidden="true" />}
          fields={FIELDS}
          schema={createInstituteSchema}
          initialValues={EMPTY}
          submitLabel="Create institute"
          onSubmit={async (values) => {
            await save(createInstituteApi(values), ({ name, isInvitationLater }) =>
              isInvitationLater
                ? `${name} created. Today's sending limit is reached, so the owner's invitation goes out on a later day.`
                : `${name} created. The owner's invitation is on its way.`
            );
            setIsCreating(false);
          }}
          onClose={() => setIsCreating(false)}
        />
      )}
      <Modal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => attempt(deleteInstituteApi(deleting.id), "Institute deleted.")}
        loading={isBusy}
        type="warning"
        title="Delete this institute?"
        message={`${deleting?.name} is deleted with its classes, settings and AI key. It has no students and no assessments. This cannot be undone.`}
        confirmText="Delete institute"
      />
    </div>
  );
}
