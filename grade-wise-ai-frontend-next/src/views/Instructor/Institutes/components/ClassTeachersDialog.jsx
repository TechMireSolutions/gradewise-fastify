"use client";

import { useState } from "react";
import { FaUserTie } from "react-icons/fa";
import { addClassMembersApi, removeClassMembersApi } from "@/features/institutes/api.js";
import useInstituteActions from "@/hooks/useInstituteActions.js";
import { useInstituteStaff } from "@/hooks/useInstitutes.js";
import { DialogActions, DialogShell, ErrorState, FormFieldError } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getClassLabel, INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";

/** Chooses which staff teach a class. */
export default function ClassTeachersDialog({ institute, item, onClose }) {
  const { data, isPending, isError, error, refetch } = useInstituteStaff(institute.id);
  const { isBusy, save } = useInstituteActions();
  const [before] = useState(() => item.teachers.map(({ id }) => id));
  const [chosen, setChosen] = useState(() => new Set(before));
  const [failure, setFailure] = useState(null);

  const toggle = (id) =>
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const submit = async () => {
    const added = [...chosen].filter((id) => !before.includes(id));
    const removed = before.filter((id) => !chosen.has(id));
    setFailure(null);
    try {
      const requests = [
        added.length > 0 && addClassMembersApi(institute.id, item.id, added),
        removed.length > 0 && removeClassMembersApi(institute.id, item.id, removed),
      ].filter(Boolean);
      if (requests.length > 0) await save(Promise.all(requests).then(([first]) => first), "Teachers saved.");
      onClose();
    } catch (err) {
      setFailure(getErrorMessage(err, "The teachers could not be saved."));
    }
  };

  return (
    <DialogShell
      isOpen
      onClose={onClose}
      title="Teachers of the class"
      subtitle={getClassLabel(item)}
      icon={<FaUserTie aria-hidden="true" />}
      preventClose={isBusy}
    >
      <div className="space-y-5 p-4 sm:p-6">
        {isError ? (
          <ErrorState title="Could not load the staff" message={getErrorMessage(error)} onRetry={refetch} className="border-0" />
        ) : isPending ? (
          <p className="text-sm text-muted-foreground">Loading staff...</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {data.staff.map(({ id, name, email, role }) => (
              <li key={id}>
                <label className="flex min-h-14 cursor-pointer items-center gap-4 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={chosen.has(id)}
                    disabled={isBusy}
                    onChange={() => toggle(id)}
                    aria-label={`${name}, ${email}`}
                    className="size-5 shrink-0 cursor-pointer accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <bdi className="block truncate text-sm font-semibold text-foreground">{name}</bdi>
                    <span className="block truncate text-sm text-muted-foreground">
                      {INSTITUTE_ROLE_LABELS[role]}, {email}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <FormFieldError message={failure} />
        <DialogActions onCancel={onClose} onConfirm={submit} loading={isBusy} disabled={!data} loadingLabel="Saving...">
          Save teachers
        </DialogActions>
      </div>
    </DialogShell>
  );
}
