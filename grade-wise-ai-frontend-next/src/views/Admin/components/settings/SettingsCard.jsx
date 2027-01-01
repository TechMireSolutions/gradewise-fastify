import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Button, Modal } from "@/components/ui/index.js";
import { resetSiteSettingsAPI } from "@/features/admin/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/**
 * One group of settings: `rows` is `[[label, value]]`. With `isSaved`, "Use the default" removes what
 * was saved after showing `resetWarning`. `onChange` runs after that. `children` is the group's form.
 */
export default function SettingsCard({ group, title, icon: Icon, description, rows, isSaved, resetWarning, onEdit, onChange, children }) {
  const [isResetting, setIsResetting] = useState(false);
  const reset = useMutation({
    mutationFn: () => resetSiteSettingsAPI(group),
    onSuccess: async () => {
      setIsResetting(false);
      await onChange("The default is used again.");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const titleId = `settings-${group}`;

  return (
    <section aria-labelledby={titleId} className={cn(card, "p-5 sm:p-6")}>
      <h2 id={titleId} className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {title}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground text-pretty">{description}</p>
      <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2.5">
            <dt className="text-secondary-foreground">{label}</dt>
            <dd className="min-w-0 break-words font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button type="button" onClick={onEdit} aria-describedby={titleId}>
          Change
        </Button>
        {isSaved && (
          <Button type="button" variant="secondary" onClick={() => setIsResetting(true)} aria-describedby={titleId}>
            Use the default
          </Button>
        )}
      </div>
      {children}
      <Modal
        isOpen={isResetting}
        onClose={() => setIsResetting(false)}
        onConfirm={() => reset.mutate()}
        type="warning"
        title={`${title}: use the default?`}
        confirmText="Use the default"
        loading={reset.isPending}
      >
        {resetWarning}
      </Modal>
    </section>
  );
}
