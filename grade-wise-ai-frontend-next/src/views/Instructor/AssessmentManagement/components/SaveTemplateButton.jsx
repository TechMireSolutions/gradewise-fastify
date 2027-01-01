import { useState } from "react";
import toast from "react-hot-toast";
import { FiBookmark } from "react-icons/fi";
import { Button } from "@/components/ui/index.js";
import useMyTemplates from "../hooks/useMyTemplates.js";
import TemplateNameDialog from "./TemplateNameDialog.jsx";

/** Keeps the instructions, attempts, blocks and passages of `form` as a template of the instructor's own. */
export default function SaveTemplateButton({ form, disabled }) {
  const [isOpen, setIsOpen] = useState(false);
  const { create } = useMyTemplates();

  const save = async (name) => {
    const { prompt, maxAttempts, questionBlocks, passages } = form.getSubmission();
    await create({ name, content: { prompt, maxAttempts, questionBlocks, passages } });
    toast.success(`Template “${name}” saved. You find it when you create an assessment.`);
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => form.validateForTemplate() && setIsOpen(true)}
        disabled={disabled}
        className="w-full sm:me-auto sm:w-auto"
      >
        <FiBookmark aria-hidden="true" />
        Save as template
      </Button>
      <TemplateNameDialog
        isOpen={isOpen}
        title="Save as template"
        subtitle="Keeps the AI instructions, attempts, question blocks and passages"
        initialName={form.values.formState.title.trim()}
        submitLabel="Save template"
        onSubmit={save}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
