import { useState } from "react";
import { FiBookmark } from "react-icons/fi";
import { DialogActions, DialogShell, FormFieldError, Input, Label, Select } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { changeBlockField, settleBlockField } from "../utils/assessmentFormValues.js";
import { getMarkingErrors } from "../utils/assessmentValidation.js";
import { focusField } from "../utils/focusField.js";
import { applyMarkingSet, toMarkingSet } from "../utils/markingSets.js";
import { createBlockForType, QUESTION_TYPE_LIST } from "../utils/questionBlockTypes.js";
import BlockMarksField from "./BlockMarksField.jsx";
import MarkingInputs from "./MarkingInputs.jsx";

/** In place of a block's position in the ids of the fields. */
const PLACE = "set";

function SetForm({ set, onSubmit, onClose }) {
  const [name, setName] = useState(set?.name ?? "");
  // A set is filled in like the block that will use it.
  const [block, setBlock] = useState(() => {
    const empty = createBlockForType(set?.questionType ?? "short_answer");
    return set ? applyMarkingSet(empty, set) : empty;
  });
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [failure, setFailure] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const change = (_place, field, value) => setBlock((current) => changeBlockField(current, field, value));
  const settle = (_place, field) => setBlock((current) => settleBlockField(current, field));
  const wrong = {
    ...(!name.trim() && { "set-name": "Give the set a name." }),
    ...Object.fromEntries(Object.entries(getMarkingErrors(block)).map(([field, message]) => [`${field}-${PLACE}`, message])),
  };
  const errors = hasSubmitted ? wrong : {};
  const fieldProps = { block, index: PLACE, errors, onChange: change, onBlur: settle, disabled: isSaving };

  const handleSubmit = async (event) => {
    event.preventDefault();
    // The dialog can be opened from inside the assessment form, which must not be sent too.
    event.stopPropagation();
    setHasSubmitted(true);
    const [firstError] = Object.keys(wrong);
    if (firstError) return focusField(firstError);
    setIsSaving(true);
    setFailure(null);
    try {
      await onSubmit(toMarkingSet(name.trim(), block));
      onClose();
    } catch (error) {
      setFailure(getErrorMessage(error, "The set was not saved. Please try again."));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="@container space-y-5 p-4 sm:p-6">
      <div className="grid gap-4 @sm:grid-cols-2">
        <div>
          <Label htmlFor="set-name">Name</Label>
          <Input
            id="set-name"
            hasIcon={false}
            dir="auto"
            autoComplete="off"
            maxLength={ASSESSMENT_LIMITS.MAX_SET_NAME}
            placeholder="For example: Biology definitions"
            value={name}
            error={Boolean(errors["set-name"])}
            aria-describedby={errors["set-name"] ? "set-name-error" : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FormFieldError id="set-name-error" message={errors["set-name"]} />
        </div>
        <div>
          <Label htmlFor="set-type">Question type</Label>
          <Select
            id="set-type"
            value={block.questionType}
            aria-describedby={set ? "set-type-hint" : undefined}
            onChange={(event) => setBlock(createBlockForType(event.target.value))}
            disabled={Boolean(set)}
          >
            {QUESTION_TYPE_LIST.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          {set && (
            <p id="set-type-hint" className="mt-1 text-xs text-muted-foreground">
              The type of a saved set stays.
            </p>
          )}
        </div>
      </div>
      <MarkingInputs {...fieldProps}>
        <BlockMarksField {...fieldProps} label="Positive Marks (Per Correct)" />
      </MarkingInputs>
      {set && (
        <p className="text-sm text-muted-foreground text-pretty">
          Assessments that use this set keep their rules. Their question blocks will offer the change.
        </p>
      )}
      <FormFieldError message={failure} />
      <DialogActions onCancel={onClose} loading={isSaving} loadingLabel="Saving…">
        Save set
      </DialogActions>
    </form>
  );
}

/** Makes a marking set, or changes `set`. Show it only while it is open. `onSubmit` may reject: the reason is shown. */
export default function MarkingSetDialog({ set, onSubmit, onClose }) {
  return (
    <DialogShell isOpen onClose={onClose} title={set ? "Change marking set" : "New marking set"} icon={<FiBookmark aria-hidden="true" />} maxWidth="max-w-2xl">
      <SetForm set={set} onSubmit={onSubmit} onClose={onClose} />
    </DialogShell>
  );
}
