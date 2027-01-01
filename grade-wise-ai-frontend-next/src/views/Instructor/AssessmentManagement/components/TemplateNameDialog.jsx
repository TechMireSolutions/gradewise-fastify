import { useState } from "react";
import { FiLayout } from "react-icons/fi";
import { DialogActions, DialogShell, FormFieldError, Input, Label } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const MAX_NAME = 60;

function NameForm({ noun, initialName, submitLabel, onSubmit, onClose }) {
  const [name, setName] = useState(initialName.slice(0, MAX_NAME));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    // The dialog can be opened from inside the assessment form, which must not be sent too.
    event.stopPropagation();
    if (!name.trim()) return setError(`Give the ${noun} a name.`);
    setIsSaving(true);
    try {
      await onSubmit(name.trim());
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 p-4 sm:p-6">
      <div>
        <Label htmlFor="template-name">{noun[0].toUpperCase() + noun.slice(1)} name</Label>
        <Input
          id="template-name"
          type="text"
          dir="auto"
          hasIcon={false}
          autoComplete="off"
          maxLength={MAX_NAME}
          value={name}
          error={Boolean(error)}
          aria-describedby={error ? "template-name-error" : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
        />
        <FormFieldError id="template-name-error" message={error} />
      </div>
      <DialogActions onCancel={onClose} loading={isSaving} loadingLabel="Saving…">
        {submitLabel}
      </DialogActions>
    </form>
  );
}

/** Asks for the name of a template, or of another `noun`. `onSubmit(name)` may reject: its message is shown under the field. */
export default function TemplateNameDialog({ isOpen, noun = "template", title, subtitle, initialName = "", submitLabel, onSubmit, onClose }) {
  return (
    <DialogShell isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle} icon={<FiLayout aria-hidden="true" />} maxWidth="max-w-md">
      <NameForm noun={noun} initialName={initialName} submitLabel={submitLabel} onSubmit={onSubmit} onClose={onClose} />
    </DialogShell>
  );
}
