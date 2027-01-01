import { Input, Label, Textarea } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { PASSAGE_LIMITS, PASSAGE_SOURCES, PASSAGE_SUGGESTIONS, findPassageSource } from "@/config/passages.js";
import { cn } from "@/lib/cn.js";
import { examText, focusRing } from "@/lib/ui.js";
import { countWords } from "@/utils/countWords.js";
import { detectUrdu } from "@/utils/translations.js";
import SettingChoice from "../../Institutes/components/SettingChoice.jsx";
import { toggleSuggestion } from "../utils/aiSuggestions.js";
import { getPageRangeWarning } from "../utils/assessmentValidation.js";
import AiInstructionsField from "./AiInstructionsField.jsx";
import BlockInputField from "./BlockInputField.jsx";

const PAGE_INPUT = { inputMode: "numeric", min: 1, max: ASSESSMENT_LIMITS.MAX_PAGE, step: "1", placeholder: "Any" };

/** The text that students read, exactly as it was pasted. A text that is too long is never cut without saying so. */
function PastedText({ id, text, error, onChange, onBlur, disabled }) {
  const isTooLong = text.length > PASSAGE_LIMITS.MAX_TEXT;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>Text of the passage</Label>
        <span className={cn("text-xs tabular-nums", isTooLong ? "font-semibold text-red-700 dark:text-red-400" : "text-muted-foreground")}>
          {countWords(text).toLocaleString("en")} words · {text.length.toLocaleString("en")} / {PASSAGE_LIMITS.MAX_TEXT.toLocaleString("en")} characters
        </span>
      </div>
      <Textarea
        id={id}
        dir="auto"
        lang={detectUrdu(text)}
        rows={8}
        value={text}
        error={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        className={cn("w-full max-h-[32rem] [field-sizing:content] min-h-48", examText)}
      />
      <FormFieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Where a passage comes from, and what that source needs. */
export default function PassageFields({ passage, index, hasPdfLink, pdfs, errors, onChange, onBlur, disabled }) {
  const { source } = passage;
  const isPasted = source === "pasted";
  const idOf = (name) => `${name}-${index}`;
  const fieldProps = { index, onChange, onBlur, disabled };
  const showsPages = !isPasted && (hasPdfLink || Boolean(passage.pageFrom || passage.pageTo));

  return (
    <div className="space-y-4">
      <div id={idOf("passageSource")} tabIndex={-1} className={cn("rounded-lg", focusRing)}>
        <SettingChoice
          name={idOf("source")}
          legend="Where does the text come from?"
          hint={findPassageSource(source).hint}
          options={PASSAGE_SOURCES}
          value={source}
          onChange={(value) => onChange(index, "source", value)}
          disabled={disabled}
        />
        <FormFieldError message={errors[idOf("passageSource")]} />
      </div>

      <div>
        <Label htmlFor={idOf("passageTitle")}>Title (optional)</Label>
        <Input
          id={idOf("passageTitle")}
          dir="auto"
          hasIcon={false}
          value={passage.title}
          maxLength={PASSAGE_LIMITS.MAX_TITLE}
          error={Boolean(errors[idOf("passageTitle")])}
          aria-describedby={errors[idOf("passageTitle")] ? `${idOf("passageTitle")}-error` : undefined}
          placeholder={source === "ai" ? "Left empty, the AI writes one" : undefined}
          onChange={(event) => onChange(index, "title", event.target.value)}
          onBlur={() => onBlur(index, "title")}
          disabled={disabled}
        />
        <FormFieldError id={`${idOf("passageTitle")}-error`} message={errors[idOf("passageTitle")]} />
      </div>

      {isPasted && (
        <PastedText
          id={idOf("passageText")}
          text={passage.text}
          error={errors[idOf("passageText")]}
          onChange={(text) => onChange(index, "text", text)}
          onBlur={() => onBlur(index, "text")}
          disabled={disabled}
        />
      )}

      {source === "ai" && (
        <AiInstructionsField
          id={idOf("passageInstructions")}
          label="What should the AI write about?"
          value={passage.instructions}
          maxLength={PASSAGE_LIMITS.MAX_INSTRUCTIONS}
          suggestions={PASSAGE_SUGGESTIONS}
          suggestionsLabel={`Quick suggestions for passage ${index + 1}`}
          onToggleSuggestion={(phrase) => onChange(index, "instructions", toggleSuggestion(passage.instructions, phrase))}
          error={errors[idOf("passageInstructions")]}
          hint="Students never see this. Left empty, the AI uses the instructions and links of the whole exam."
          rows={2}
          placeholder="For example: How a village got clean water."
          onChange={(event) => onChange(index, "instructions", event.target.value)}
          onBlur={() => onBlur(index, "instructions")}
          disabled={disabled}
          className="min-h-[4.5rem]"
        />
      )}

      {!isPasted && (
        <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
          <BlockInputField
            {...fieldProps}
            id={idOf("passageLength")}
            label="Length (words)"
            field="length"
            value={passage.length}
            error={errors[idOf("passageLength")]}
            inputMode="numeric"
            min={PASSAGE_LIMITS.MIN_LENGTH}
            max={PASSAGE_LIMITS.MAX_LENGTH}
            step="10"
            required
          >
            <p className="mt-1 text-xs text-muted-foreground text-pretty">About this long. A text always ends with a whole sentence.</p>
          </BlockInputField>
          {showsPages && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                <BlockInputField {...fieldProps} {...PAGE_INPUT} id={idOf("passagePageFrom")} label="From PDF page" field="pageFrom" value={passage.pageFrom} error={errors[idOf("passagePageFrom")]} />
                <BlockInputField {...fieldProps} {...PAGE_INPUT} id={idOf("passagePageTo")} label="To PDF page" field="pageTo" value={passage.pageTo} error={errors[idOf("passagePageTo")]} />
              </div>
              <FormFieldError tone="warning" message={getPageRangeWarning(passage, pdfs)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
