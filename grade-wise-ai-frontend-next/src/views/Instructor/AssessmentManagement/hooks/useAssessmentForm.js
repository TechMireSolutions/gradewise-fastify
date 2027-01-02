import { useCallback, useState } from "react";
import {
  applyTemplate as fillFromTemplate,
  createEmptyValues,
  getDefaultAttempts,
  isWorthKeeping,
  toSubmission,
} from "../utils/assessmentFormData.js";
import { settleNumber } from "../utils/assessmentFormValues.js";
import { toggleSuggestion } from "../utils/aiSuggestions.js";
import { getFieldKey, validateAssessmentBuilder } from "../utils/assessmentValidation.js";
import { buildSuggestedBlocks } from "../utils/questionSuggestion.js";
import { focusField } from "../utils/focusField.js";
import useBlockViews from "./useBlockViews.js";
import useLinkChecks from "./useLinkChecks.js";
import useLinkEntries from "./useLinkEntries.js";
import useQuestionBlocks from "./useQuestionBlocks.js";
import useUndo from "./useUndo.js";

/** The state of the create and edit forms. `values` is described in `assessmentFormData.js`. */
export default function useAssessmentForm() {
  const [formState, setFormState] = useState(() => createEmptyValues().formState);
  const [appliedTemplate, setAppliedTemplate] = useState(null);
  const [savedVersion, setSavedVersion] = useState(null);
  /** Input ids that were left once. The rows they belong to can move, so see `getFieldKey`. */
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const undo = useUndo();
  const linkChecks = useLinkChecks();
  const links = useLinkEntries();
  const { views: blockViews, changeViews } = useBlockViews();

  // Blocks that were edited are no longer the template's, but its instructions still are.
  const forgetTemplateBlocks = useCallback(() => setAppliedTemplate((prev) => prev && { ...prev, id: null }), []);
  const blocks = useQuestionBlocks({
    markTouched: (inputId) => markTouched(inputId),
    onEdit: forgetTemplateBlocks,
    offerUndo: undo.offer,
  });

  const { linkEntries, setLinkEntries } = links;
  const { content, setContent } = blocks;
  const { questionBlocks, passages } = content;
  const values = { formState, linkEntries, questionBlocks, passages, appliedTemplate };
  const formData = { ...formState, externalLinks: linkEntries.map((entry) => entry.url) };

  function markTouched(inputId) {
    setTouched((prev) => ({ ...prev, [getFieldKey(inputId, values)]: true }));
  }

  const loadValues = useCallback((next) => {
    setFormState(next.formState);
    setLinkEntries(next.linkEntries);
    setContent({ questionBlocks: next.questionBlocks, passages: next.passages });
    setAppliedTemplate(next.appliedTemplate);
    setTouched({});
    setHasSubmitted(false);
  }, [setLinkEntries, setContent]);

  /** Loads what the server has. From then on, `isDirty` tells whether it was changed. */
  const loadSaved = useCallback((next) => {
    loadValues(next);
    setSavedVersion(JSON.stringify(toSubmission(next)));
  }, [loadValues]);

  const applyTemplate = (template) => {
    const next = fillFromTemplate(values, template);
    loadValues(next);
    // A list of blocks to look through first. Each opens with a click.
    changeViews(next.questionBlocks.map(({ id }) => id), { isCollapsed: true });
    const keptOwn = template.prompt && next.formState.prompt !== template.prompt;
    const hasNewPrompt = next.formState.prompt !== formState.prompt;
    // The instructions are further up the page, where the change is not seen.
    const aboutPrompt = keptOwn ? " Your own instructions for the exam were kept." : hasNewPrompt ? " It filled in the AI instructions too." : "";
    undo.offer(
      `“${template.label}” applied.${aboutPrompt}`,
      () => {
        loadValues(values);
        focusField("templates");
      }
    );
  };

  const resetForm = () => {
    loadValues(createEmptyValues());
    if (isWorthKeeping(values)) undo.offer("The form was cleared.", () => {
        loadValues(values);
        focusField("title");
      });
    focusField("title");
  };

  const { errors } = validateAssessmentBuilder(formData, questionBlocks, passages);
  const visibleErrors = Object.fromEntries(
    Object.entries(errors).filter(([inputId]) => hasSubmitted || touched[getFieldKey(inputId, values)])
  );

  /** Shows every error and goes to the first. Resolves to whether there was none. */
  const validateForSubmit = () => {
    setHasSubmitted(true);
    const { valid, firstErrorId } = validateAssessmentBuilder(formData, questionBlocks, passages);
    if (!valid) focusField(firstErrorId);
    return valid;
  };

  /** Checks only what a template keeps: the attempts, the instructions, the blocks and the passages. */
  const validateForTemplate = () => {
    const wrong = Object.keys(errors).filter(
      (inputId) => /^(questionBlocks|maxAttempts)$/.test(inputId) || (/-\d+$/.test(inputId) && !/^(external-link|passageSource)/.test(inputId))
    );
    wrong.forEach(markTouched);
    if (wrong.length > 0) focusField(wrong[0]);
    return wrong.length === 0;
  };

  const handleFieldBlur = (inputId) => {
    markTouched(inputId);
    if (inputId === "maxAttempts") {
      setFormState((prev) => ({ ...prev, maxAttempts: settleNumber(prev.maxAttempts, getDefaultAttempts()) }));
    }
    const [, linkIndex] = /^external-link-(\d+)$/.exec(inputId) ?? [];
    if (linkIndex) linkChecks.checkOnce(linkEntries[Number(linkIndex)]?.url ?? "");
  };

  return {
    values,
    loadValues,
    loadSaved,
    applyTemplate,
    resetForm,
    undo,
    /** Whether a loaded assessment has edits that are not saved yet. */
    isDirty: savedVersion !== null && JSON.stringify(toSubmission(values)) !== savedVersion,
    getSubmission: () => toSubmission(values),
    validateForSubmit,
    validateForTemplate,
    /** Everything `AssessmentFormSections` needs to draw and edit the fields. */
    sectionProps: {
      formData,
      linkEntries,
      questionBlocks,
      blockViews,
      passages,
      linkChecks,
      undo,
      errors: visibleErrors,
      hasSubmitted,
      onInputChange: ({ target: { name, value } }) => setFormState((prev) => ({ ...prev, [name]: value })),
      onFieldBlur: handleFieldBlur,
      onToggleDirective: (phrase) => {
        setFormState((prev) => ({ ...prev, prompt: toggleSuggestion(prev.prompt, phrase) }));
        markTouched("prompt");
      },
      onLinkChange: links.changeLink,
      onAddLink: links.addLink,
      onRemoveLink: links.removeLink,
      onBlockViewChange: changeViews,
      onBlockChange: blocks.changeBlock,
      onBlockBlur: blocks.settleBlock,
      onAddBlock: blocks.addBlock,
      onDuplicateBlock: blocks.duplicateBlock,
      onMoveBlock: blocks.moveBlock,
      onRemoveBlock: blocks.removeBlock,
      onAddPassage: blocks.addPassage,
      onPassageChange: blocks.changePassage,
      onPassageBlur: blocks.settlePassage,
      onMovePassage: blocks.movePassage,
      onRemovePassage: blocks.removePassage,
      onUseSuggestion: (counts) =>
        blocks.replacePlainBlocks(buildSuggestedBlocks(counts), "Your question blocks were replaced with the suggested questions."),
    },
  };
}
