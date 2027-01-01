"use client";

import { useState } from "react";
import { FaPen } from "react-icons/fa";
import { FormDialog } from "@/components/ui";
import { getMarkForm } from "@/utils/markChange.js";

/** Lets a teacher replace the mark of one answer. Show it only while it is open. */
export default function ChangeMarkDialog({ question, lang, onSave, onClose }) {
  const [{ toRequest, ...form }] = useState(() => getMarkForm(question, lang));
  return (
    <FormDialog
      {...form}
      title={`Change the mark of question ${question.number}`}
      subtitle="The total, the percentage and the reports follow."
      icon={<FaPen aria-hidden="true" />}
      submitLabel="Save mark"
      onSubmit={async (values) => {
        await onSave(question.questionId, toRequest(values));
        onClose();
      }}
      onClose={onClose}
    />
  );
}
