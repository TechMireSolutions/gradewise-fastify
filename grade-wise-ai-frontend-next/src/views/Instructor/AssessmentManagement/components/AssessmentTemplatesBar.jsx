"use client";

import { FiLayout } from "react-icons/fi";
import { ASSESSMENT_PRESETS } from "../utils/assessmentPresets.js";
import FormSectionCard from "./FormSectionCard.jsx";
import MyTemplates from "./MyTemplates.jsx";
import TemplateCard from "./TemplateCard.jsx";

/** Templates to start from. Applying one can be undone. */
export default function AssessmentTemplatesBar({ activeId = null, onApply, disabled = false }) {
  return (
    <FormSectionCard id="templates-title" focusId="templates" icon={FiLayout} title="Quick-start templates" description="Fills in the question blocks, AI instructions and attempts. You can undo it.">
      <div className="grid grid-cols-1 gap-2 @2xs:grid-cols-2 @sm:gap-3 @lg:grid-cols-4">
        {ASSESSMENT_PRESETS.map(({ id, label, description, starterPrompt, maxAttempts, blocks }) => (
          <TemplateCard
            key={id}
            label={label}
            description={description}
            blocks={blocks}
            maxAttempts={maxAttempts}
            isActive={activeId === id}
            onApply={() => onApply({ id, label, prompt: starterPrompt, maxAttempts, blocks })}
            disabled={disabled}
          />
        ))}
      </div>
      <MyTemplates activeId={activeId} onApply={onApply} disabled={disabled} />
    </FormSectionCard>
  );
}
