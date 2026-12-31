"use client";

import { useState } from "react";
import { FaChalkboardTeacher, FaPlus } from "react-icons/fa";
import { copyClassApi, createClassApi, deleteClassApi, updateClassApi } from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import { useInstituteClasses } from "@/hooks/useInstitutes.js";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import { Button, EmptyState, ErrorState, FormDialog, Modal } from "@/components/ui/index.js";
import { classSchema } from "@/schemas/instituteSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getClassLabel, getNextSchoolYear } from "@/utils/institutes.js";
import ClassCard from "./ClassCard.jsx";
import ClassTeachersDialog from "./ClassTeachersDialog.jsx";

const FIELDS = [
  { name: "name", label: "Class name", placeholder: "e.g., 9-A", dir: "auto", autoFocus: true },
  { name: "schoolYear", label: "School year", placeholder: "e.g., 2026-27", hint: "2026 or 2026-27" },
];

/** What the class form does, by the kind of dialog that is open. `target` is the class it was opened for. */
const FORMS = {
  create: {
    title: "Add a class",
    submitLabel: "Add class",
    getValues: () => ({ name: "", schoolYear: "" }),
    send: (instituteId, _target, values) => createClassApi(instituteId, values),
    message: "Class added. Now choose its teachers and students.",
  },
  edit: {
    title: "Rename class",
    submitLabel: "Save",
    getValues: ({ name, schoolYear }) => ({ name, schoolYear }),
    send: (instituteId, target, values) => updateClassApi(instituteId, target.id, values),
    message: "Class saved.",
  },
  copy: {
    title: "Copy to next year",
    subtitle: "Makes a new class with the same teachers and students. The old one keeps its results.",
    submitLabel: "Make the new class",
    getValues: ({ name, schoolYear }) => ({ name, schoolYear: getNextSchoolYear(schoolYear) }),
    send: (instituteId, target, values) => copyClassApi(instituteId, target.id, values),
    message: ({ copied }) => `New class made with ${copied} ${copied === 1 ? "person" : "people"}.`,
  },
};

/** The classes of an institute, newest school year first. Owners and admins change them. */
export default function ClassesPanel({ institute, onOpenClass }) {
  const { classes, isPending, isError, error, isFetching, refetch } = useInstituteClasses(institute.id);
  const { isBusy, save, attempt } = useInstituteActions();
  /** `{ type, target }`: "create", "edit", "copy", "teachers" or "delete". */
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const { canManage } = institute;
  const form = FORMS[dialog?.type];

  const addButton = canManage && (
    <Button type="button" onClick={() => setDialog({ type: "create" })}>
      <FaPlus aria-hidden="true" />
      Add class
    </Button>
  );

  return (
    <>
      {isError ? (
        <ErrorState title="Could not load the classes" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
      ) : isPending ? (
        <CardListSkeleton count={3} />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={FaChalkboardTeacher}
          title="No classes yet"
          description={
            canManage
              ? "A class belongs to one school year. With classes you enroll all their students at once."
              : "You are not in a class yet. The institute's owner or admins put teachers in classes."
          }
          action={addButton}
        />
      ) : (
        <>
          {canManage && <div className="mb-4 flex justify-end">{addButton}</div>}
          <ul className="grid gap-4 md:grid-cols-2">
            {classes.map((item) => (
              <ClassCard
                key={item.id}
                item={item}
                canManage={canManage}
                onOpen={() => onOpenClass(item.id)}
                onAct={(type) => setDialog({ type, target: item })}
              />
            ))}
          </ul>
        </>
      )}

      {form && (
        <FormDialog
          title={form.title}
          subtitle={form.subtitle}
          fields={FIELDS}
          schema={classSchema}
          initialValues={form.getValues(dialog.target)}
          submitLabel={form.submitLabel}
          onSubmit={async (values) => {
            await save(form.send(institute.id, dialog.target, values), form.message);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog?.type === "teachers" && <ClassTeachersDialog institute={institute} item={dialog.target} onClose={close} />}
      <Modal
        isOpen={dialog?.type === "delete"}
        onClose={close}
        onConfirm={() => attempt(deleteClassApi(institute.id, dialog.target.id), "Class deleted.")}
        loading={isBusy}
        type="warning"
        title="Delete this class?"
        message={`${dialog?.target ? getClassLabel(dialog.target) : "The class"} is deleted. Its students and teachers stay in the institute.`}
        confirmText="Delete class"
      />
    </>
  );
}
