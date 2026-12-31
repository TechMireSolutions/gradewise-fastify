import { useState } from "react";
import { FaPen, FaTimes } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { Button, Input, Label, StatusBadge } from "@/components/ui/index.js";

const STATUSES = {
  new: { label: "New", variant: "success" },
  existing: { label: "Already registered", variant: "info" },
  invalid: { label: "Needs fixing", variant: "warning" },
  unavailable: { label: "Can't be used", variant: "danger" },
  checking: { label: "Checking", variant: "neutral" },
};

function EditForm({ student, hasRollNumber, onSave, onClose }) {
  const [name, setName] = useState(student.name);
  const [email, setEmail] = useState(student.email);
  const [rollNumber, setRollNumber] = useState(student.rollNumber);
  const id = `import-row-${student.key}`;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          name: name.replace(/\s+/g, " ").trim(),
          email: email.trim().toLowerCase(),
          rollNumber: rollNumber.trim().toUpperCase(),
        });
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className={cn(
        "grid gap-3 px-4 py-3 @2xl:items-end sm:px-6",
        hasRollNumber ? "@2xl:grid-cols-[1fr_1fr_8rem_auto]" : "@2xl:grid-cols-[1fr_1fr_auto]"
      )}
    >
      <div>
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input id={`${id}-name`} hasIcon={false} dir="auto" autoFocus value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div>
        <Label htmlFor={`${id}-email`}>Email</Label>
        <Input id={`${id}-email`} hasIcon={false} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      {hasRollNumber && (
        <div>
          <Label htmlFor={`${id}-roll`}>Roll number</Label>
          <Input id={`${id}-roll`} hasIcon={false} value={rollNumber} onChange={(event) => setRollNumber(event.target.value)} />
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

const iconButton =
  "flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50";

/** One student of the list: what will happen, with buttons to correct or remove the row. */
export default function ImportRow({ student, hasRollNumber, disabled, isEditing, onEdit, onClose, onSave, onRemove }) {
  const { name, email, rollNumber, status, problem } = student;
  if (isEditing) {
    return (
      <li>
        <EditForm student={student} hasRollNumber={hasRollNumber} onSave={onSave} onClose={onClose} />
      </li>
    );
  }

  const who = name || email;
  const { label, variant } = STATUSES[status];
  return (
    <li className="flex items-center gap-2 py-3 ps-4 pe-2 sm:ps-6 sm:pe-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <bdi className={cn("max-w-full truncate text-sm font-semibold", name ? "text-foreground" : "text-muted-foreground")}>
            {name || "No name"}
          </bdi>
          <StatusBadge size="sm" variant={variant}>
            {label}
          </StatusBadge>
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {[email || "No email address", rollNumber && `roll number ${rollNumber}`].filter(Boolean).join(", ")}
        </p>
        {problem && <p className="mt-1 text-sm text-amber-700 dark:text-amber-400 text-pretty">{problem}</p>}
      </div>
      <button type="button" onClick={onEdit} disabled={disabled} aria-label={`Edit ${who}`} className={cn(iconButton, focusRing)}>
        <FaPen aria-hidden="true" />
      </button>
      <button type="button" onClick={onRemove} disabled={disabled} aria-label={`Remove ${who} from the list`} className={cn(iconButton, focusRing)}>
        <FaTimes aria-hidden="true" />
      </button>
    </li>
  );
}
