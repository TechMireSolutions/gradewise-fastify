import { useState } from "react";
import { FaColumns } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { Button, Label, Select } from "@/components/ui/index.js";
import { needsColumns } from "@/utils/studentImport.js";

const FIELDS = [
  { name: "name", label: "Name", isOptional: false },
  { name: "lastName", label: "Last name", isOptional: true },
  { name: "email", label: "Email", isOptional: false },
  { name: "rollNumber", label: "Roll number", isOptional: true, isForInstitute: true },
];

/** Which column holds what. Opens by itself when the columns were not recognised. */
export default function ColumnPicker({ studentImport }) {
  const { rows, layout, changeLayout, busy, isForInstitute } = studentImport;
  const { hasHeader, columns } = layout;
  const isMissing = needsColumns(columns);
  const [isOpen, setIsOpen] = useState(isMissing);

  return (
    <div className="space-y-3">
      {isMissing && (
        <p role="alert" className="text-sm font-medium text-amber-700 dark:text-amber-400">
          Choose which columns hold the names and the {isForInstitute ? "email addresses or roll numbers" : "email addresses"}.
        </p>
      )}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="import-columns"
      >
        <FaColumns aria-hidden="true" />
        {isOpen ? "Hide columns" : "Change columns"}
      </Button>
      {isOpen && (
        <div id="import-columns" className="space-y-3 rounded-lg border border-border bg-input/50 p-4">
          <div className={cn("grid gap-3", isForInstitute ? "@md:grid-cols-2" : "@2xl:grid-cols-3")}>
            {FIELDS.filter((field) => isForInstitute || !field.isForInstitute).map(({ name, label, ...field }) => {
              // In an institute a roll number can take the place of the email address.
              const isOptional = field.isOptional || (isForInstitute && name === "email");
              return (
                <div key={name}>
                  <Label htmlFor={`import-column-${name}`}>{label} column</Label>
                  <Select
                    id={`import-column-${name}`}
                    value={columns[name] ?? ""}
                    disabled={busy !== null}
                    onChange={({ target }) =>
                      changeLayout({ columns: { ...columns, [name]: target.value === "" ? null : Number(target.value) } })
                    }
                  >
                    {(isOptional || columns[name] === null) && (
                      <option value="">{isOptional ? "None" : "Choose a column"}</option>
                    )}
                    {rows[0].map((cell, index) => (
                      <option key={index} value={index}>
                        {index + 1}: {cell || "(empty)"}
                      </option>
                    ))}
                  </Select>
                </div>
              );
            })}
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={hasHeader}
              disabled={busy !== null}
              onChange={() => changeLayout({ hasHeader: !hasHeader })}
              className="size-5 shrink-0 cursor-pointer accent-primary"
            />
            The first row is a heading, not a student
          </label>
          <p className="text-xs text-muted-foreground">Changing the columns reads the list again and undoes your corrections.</p>
        </div>
      )}
    </div>
  );
}
