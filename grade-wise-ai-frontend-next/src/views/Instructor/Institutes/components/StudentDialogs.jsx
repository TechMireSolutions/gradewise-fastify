"use client";

import { z } from "zod";
import {
  addClassMembersApi,
  changeRollNumberApi,
  removeClassMembersApi,
  removeInstituteStudentApi,
} from "@/features/institutes/api.js";
import { importStudentsApi } from "@/features/students/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import ReissueDialog from "@/components/student-import/ReissueDialog.jsx";
import { FormDialog, Modal } from "@/components/ui/index.js";
import { rollNumberSchema, typedStudentSchema } from "@/schemas/instituteSchemas.js";
import { getClassLabel } from "@/utils/institutes.js";
import { countStudents } from "@/utils/studentImport.js";

const ROLL_FIELD = {
  name: "rollNumber",
  label: "Roll number (optional)",
  hint: "Unique in this institute, for example 1042 or 9A-07.",
};

/** What adding one student did, or an error that says why it did nothing. */
function describeAdded({ created, unavailable, invitationsLater }, name) {
  if (unavailable.length > 0) throw new Error("This person works in the institute, so they cannot be its student.");
  if (created === 0) return `${name} already has an account and is now in the institute.`;
  return invitationsLater > 0
    ? `${name} was added. Today's sending limit is reached, so the invitation goes out on a later day.`
    : `${name} was added. The invitation is on its way.`;
}

/** The dialogs of the Students tab. `type` names the open one, and `student` is whom it is about. */
export default function StudentDialogs({ type, student, institute, classes, classId, list, onClose }) {
  const { isBusy, save, attempt } = useInstituteActions();
  const classOptions = classes.map((item) => ({ value: String(item.id), label: getClassLabel(item) }));
  const ticked = [...list.selection.keys()];
  const openClass = classes.find(({ id }) => String(id) === classId);

  if (type === "reissue") {
    return <ReissueDialog students={[student]} instituteId={institute.id} onClose={onClose} onReissued={list.query.refetch} />;
  }

  if (type === "remove") {
    return (
      <Modal
        isOpen
        onClose={onClose}
        onConfirm={() => attempt(removeInstituteStudentApi(institute.id, student.id), `${student.name} left the institute.`)}
        loading={isBusy}
        type="warning"
        title={`Remove ${student.name}?`}
        message="They leave the institute, its classes and the exams they have not started. Their account and results stay."
        confirmText="Remove from institute"
      />
    );
  }

  if (type === "removeFromClass") {
    return (
      <Modal
        isOpen
        onClose={onClose}
        onConfirm={async () => {
          const done = await attempt(
            removeClassMembersApi(institute.id, classId, ticked),
            ({ removed }) => `${countStudents(removed)} taken out of the class.`
          );
          if (done) list.clearSelection();
        }}
        loading={isBusy}
        type="warning"
        title="Take them out of the class?"
        message={`${countStudents(ticked.length)} leave ${openClass ? getClassLabel(openClass) : "this class"}. They stay in the institute.`}
        confirmText="Take out of class"
      />
    );
  }

  const forms = {
    add: {
      title: "Add student",
      subtitle: "Someone new gets a link by email to choose a password. An existing account is only added.",
      fields: [
        { name: "name", label: "Full name", dir: "auto", autoFocus: true },
        { name: "email", label: "Email address", type: "email" },
        ROLL_FIELD,
        ...(classOptions.length > 0
          ? [{ name: "classId", label: "Class (optional)", options: [{ value: "", label: "No class" }, ...classOptions] }]
          : []),
      ],
      schema: typedStudentSchema,
      initialValues: { name: "", email: "", rollNumber: "", classId },
      submitLabel: "Add student",
      onSubmit: ({ name, email, rollNumber, classId: joins }) =>
        save(
          importStudentsApi({
            students: [{ name, email, ...(rollNumber.trim() && { rollNumber }) }],
            signInMethod: "invite",
            instituteId: institute.id,
            ...(joins && { classId: Number(joins) }),
          }),
          (result) => describeAdded(result, name.trim())
        ),
    },
    roll: {
      title: "Roll number",
      subtitle: student?.name,
      fields: [{ ...ROLL_FIELD, autoFocus: true }],
      schema: rollNumberSchema,
      initialValues: { rollNumber: student?.rollNumber ?? "" },
      submitLabel: "Save",
      onSubmit: ({ rollNumber }) =>
        save(changeRollNumberApi(institute.id, student.id, rollNumber.trim() || null), "Roll number saved."),
    },
    addToClass: {
      title: "Put in a class",
      subtitle: countStudents(ticked.length),
      fields: [
        {
          name: "classId",
          label: "Class",
          options: [{ value: "", label: "Choose a class" }, ...classOptions],
          hint: classOptions.length === 0 ? "There is no class yet. Add one in the Classes tab." : undefined,
        },
      ],
      schema: z.object({ classId: z.string().min(1, "Choose a class") }),
      initialValues: { classId: "" },
      submitLabel: "Put in class",
      onSubmit: async ({ classId: joins }) => {
        await save(
          addClassMembersApi(institute.id, joins, ticked),
          ({ added }) => (added > 0 ? `${countStudents(added)} put in the class.` : "They were in this class already.")
        );
        list.clearSelection();
      },
    },
  };
  const { onSubmit, ...form } = forms[type];
  return (
    <FormDialog
      key={type}
      {...form}
      onSubmit={async (values) => {
        await onSubmit(values);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
