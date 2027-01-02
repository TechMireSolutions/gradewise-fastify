"use client";

import { useState } from "react";
import { FiPlus } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { FormFieldError, Label, Select } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS, BLOCK_DIFFICULTIES, THINKING_LEVELS } from "@/config/assessmentRules.js";
import AiInstructionsField from "./AiInstructionsField.jsx";
import BlockInputField from "./BlockInputField.jsx";
import { focusField } from "../utils/focusField.js";
import { toggleSuggestion } from "../utils/aiSuggestions.js";
import { getPageRangeWarning } from "../utils/assessmentValidation.js";
import { getTypeMeta } from "../utils/questionBlockTypes.js";

const PAGE_INPUT = { inputMode: "numeric", min: 1, max: ASSESSMENT_LIMITS.MAX_PAGE, step: "1", placeholder: "Any" };

/** One choice from a list, or none. */
function LevelSelect({ id, label, levels, value, hint, onChange, disabled }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        name={id}
        value={value ?? ""}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option value="">No preference</option>
        {levels.map((level) => (
          <option key={level.value} value={level.value}>
            {level.label}
          </option>
        ))}
      </Select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground text-pretty">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * What the AI is told for one block only: how hard, what kind of thinking, from which pages, and in the
 * instructor's words. Questions about a passage come from its text, so they have no pages.
 */
export default function BlockAiOptions({ block, index, errors, hasPdfLink, pdfs, onChange, onBlur, disabled }) {
  const [isOpened, setIsOpened] = useState(false);
  const instructionsId = `instructions-${index}`;
  const pageFromId = `pageFrom-${index}`;
  const pageToId = `pageTo-${index}`;
  const isOpen = isOpened || Boolean(block.instructions);
  const showsPages = !block.passage && (hasPdfLink || Boolean(block.pageFrom || block.pageTo));
  const thinking = THINKING_LEVELS.find(({ value }) => value === block.thinkingLevel);
  const fieldProps = { index, onChange, onBlur, disabled };

  const open = () => {
    setIsOpened(true);
    focusField(instructionsId);
  };

  return (
    <div role="group" aria-label={`AI options for block ${index + 1}`} className="space-y-4 border-t border-border/50 pt-3">
      <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
        <LevelSelect
          id={`difficulty-${index}`}
          label="Difficulty"
          levels={BLOCK_DIFFICULTIES}
          value={block.difficulty}
          onChange={(value) => onChange(index, "difficulty", value)}
          disabled={disabled}
        />
        <LevelSelect
          id={`thinkingLevel-${index}`}
          label="Thinking level"
          levels={THINKING_LEVELS}
          value={block.thinkingLevel}
          hint={thinking && `${thinking.hint} The AI does not always reach the level, so check the preview.`}
          onChange={(value) => onChange(index, "thinkingLevel", value)}
          disabled={disabled}
        />

        {showsPages && (
          <div>
            <div className="grid grid-cols-2 gap-3">
              <BlockInputField
                {...fieldProps}
                {...PAGE_INPUT}
                id={pageFromId}
                label="From PDF page"
                field="pageFrom"
                value={block.pageFrom}
                error={errors[pageFromId]}
              />
              <BlockInputField
                {...fieldProps}
                {...PAGE_INPUT}
                id={pageToId}
                label="To PDF page"
                field="pageTo"
                value={block.pageTo}
                error={errors[pageToId]}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground text-pretty">
              Count from the first page of the PDF. This can differ from the number printed on the page. With several
              PDFs, it applies to each.
            </p>
            <FormFieldError tone="warning" message={getPageRangeWarning(block, pdfs)} />
          </div>
        )}
      </div>

      {isOpen ? (
        <AiInstructionsField
          id={instructionsId}
          name={instructionsId}
          label="AI instructions for this block"
          value={block.instructions}
          maxLength={ASSESSMENT_LIMITS.MAX_BLOCK_INSTRUCTIONS}
          suggestions={getTypeMeta(block.questionType).suggestions}
          suggestionsLabel={`Quick suggestions for block ${index + 1}`}
          onToggleSuggestion={(phrase) => {
            // Removing the last phrase must not close the box.
            setIsOpened(true);
            onChange(index, "instructions", toggleSuggestion(block.instructions, phrase));
          }}
          error={errors[instructionsId]}
          hint="Added to the whole-exam instructions. If they disagree, this block wins."
          rows={2}
          placeholder="For example: Base each question on a short case study."
          onFocus={() => setIsOpened(true)}
          onChange={(event) => onChange(index, "instructions", event.target.value)}
          onBlur={() => onBlur?.(index, "instructions")}
          disabled={disabled}
          className="min-h-[4.5rem]"
        />
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={open}
          disabled={disabled}
          className={cn(btnSm.secondary, "min-h-11", focusRing)}
        >
          <FiPlus className="text-sm" aria-hidden="true" />
          Add AI instructions
        </button>
      )}
    </div>
  );
}
