import { FiLink } from "react-icons/fi";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { EXAM_LANGUAGES } from "@/utils/translations.js";
import { PROMPT_DIRECTIVE_CHIPS } from "../utils/aiSuggestions.js";
import AiInstructionsField from "./AiInstructionsField.jsx";
import AssessmentExternalLinks from "./AssessmentExternalLinks.jsx";
import FormSectionCard from "./FormSectionCard.jsx";
import FormWarning from "./FormWarning.jsx";

const LANGUAGE_NAMES = new Intl.ListFormat("en", { type: "disjunction" }).format(EXAM_LANGUAGES.map(({ name }) => name));

/**
 * What the AI writes the questions from: links, instructions or both. `hasNoTopic` warns that nothing says what to ask
 * about. The other props are those of the links.
 */
export default function AssessmentSourceCard({ prompt, errors, onChange, onBlur, onToggleDirective, hasNoTopic = false, disabled, ...linkProps }) {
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
          placeholder="e.g., Forces and motion from chapter 4. Ask about everyday examples."
          disabled={disabled}
          className="min-h-[7rem]"
        />
        <div role="status">
          {hasNoTopic && (
            <div className="mt-3">
              <FormWarning>The AI knows only the title and general instructions. Add a link, or say which topics to cover.</FormWarning>
            </div>
          )}
        </div>
        <p className="mt-4 text-xs text-muted-foreground text-pretty">
          The source can be in any language. Each student chooses {LANGUAGE_NAMES} when starting the exam.
        </p>
      </div>
    </FormSectionCard>
  );
}
