import { z } from "zod";
import { FormDialog } from "@/components/ui/index.js";
import { INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";

const schema = z.object({ successorId: z.string().min(1, "Choose who takes over") });

/** Asks who takes over the assessments of someone who leaves the staff, when they have any. */
export default function RemoveStaffDialog({ person, colleagues, onRemove, onClose }) {
  const { name, assessmentCount } = person;
  const hasWork = assessmentCount > 0;
  return (
    <FormDialog
      title={`Remove ${name}?`}
      fields={
        hasWork
          ? [
              {
                name: "successorId",
                label: `Who takes over ${assessmentCount === 1 ? "the assessment" : `the ${assessmentCount} assessments`}?`,
                options: [
                  { value: "", label: "Choose a colleague" },
                  ...colleagues.map(({ id, name: label, role }) => ({
                    value: String(id),
                    label: `${label} (${INSTITUTE_ROLE_LABELS[role]})`,
                  })),
                ],
              },
            ]
          : []
      }
      schema={hasWork ? schema : z.object({})}
      initialValues={{ successorId: "" }}
      submitLabel="Remove from institute"
      onSubmit={({ successorId }) => onRemove(successorId ? Number(successorId) : undefined)}
      onClose={onClose}
    >
      <p className="text-sm text-secondary-foreground text-pretty">
        {hasWork
          ? `The institute keeps the assessments with all students and results. ${name} gets private copies without them.`
          : `${name} no longer sees this institute, its classes or its students.`}{" "}
        Their account and private work stay as they are.
      </p>
    </FormDialog>
  );
}
