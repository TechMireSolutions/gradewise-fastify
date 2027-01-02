import { FiLink } from "react-icons/fi";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { PROMPT_DIRECTIVE_CHIPS } from "../utils/aiSuggestions.js";
import AiInstructionsField from "./AiInstructionsField.jsx";
import AssessmentExternalLinks from "./AssessmentExternalLinks.jsx";
import FormSectionCard from "./FormSectionCard.jsx";

/** What the AI writes the questions from: links, instructions or both. The other props are those of the links. */
export default function AssessmentSourceCard({ prompt, errors, onChange, onBlur, onToggleDirective, disabled, ...linkProps }) {
  return (
    <FormSectionCard id="source-title" icon={FiLink} title="Source" description="The AI writes the questions from your links, your instructions, or both">
      <AssessmentExternalLinks {...linkProps} errors={errors} onBlur={onBlur} disabled={disabled} />
      <div className="border-t border-border pt-6">
        <AiInstructionsField
          id="prompt"
          name="prompt"
          label="AI instructions"
          hint="Optional if you add a link, or if every question block has its own instructions."
          value={prompt}
          maxLength={ASSESSMENT_LIMITS.MAX_PROMPT}
          suggestions={PROMPT_DIRECTIVE_CHIPS}
          suggestionsLabel="Quick suggestions for the AI instructions"
          onToggleSuggestion={onToggleDirective}
          error={errors.prompt}
          onChange={onChange}
          onBlur={() => onBlur("prompt")}
          rows={4}
          placeholder="Provide instructions for question generation: focus areas, difficulty level, conceptual versus algorithmic balance..."
          disabled={disabled}
          className="min-h-[7rem]"
        />
      </div>
    </FormSectionCard>
  );
}
