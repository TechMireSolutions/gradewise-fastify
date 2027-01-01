"use client";

import { Button } from "@/components/ui/index.js";
import AssessmentBlueprintSummary from "./AssessmentBlueprintSummary.jsx";
import AssessmentMetadataCard from "./AssessmentMetadataCard.jsx";
import AssessmentScheduleCard from "./AssessmentScheduleCard.jsx";
import AssessmentExternalLinks from "./AssessmentExternalLinks.jsx";
import LongAnswerRelease from "./LongAnswerRelease.jsx";
import QuestionBlockList from "./QuestionBlockList.jsx";
import UndoNotice from "./UndoNotice.jsx";
import SuggestedQuestions from "./SuggestedQuestions.jsx";
import useOnlyMarkingSet from "../hooks/useOnlyMarkingSet.js";
import { computeAssessmentSummary, hasInstructions } from "../utils/assessmentSummary.js";
import { combineAnalyses } from "../utils/questionSuggestion.js";
import { getLinkError, looksLikePdf } from "@/utils/sourceLinks.js";

/** What the checked links say about the form as a whole. */
function readLinkChecks(urls, linkChecks) {
  const filled = [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
  const results = filled.map((url) => linkChecks.getResult(url));
  const pdfs = results.filter((result) => result?.ok && result.type === "pages");
  return {
    analysis: combineAnalyses(results),
    isChecking: results.includes("checking"),
    unchecked: filled.filter((url, index) => !results[index] && !getLinkError(url)),
    pdfs,
    hasPdf: pdfs.length > 0 || filled.some(looksLikePdf),
    allFailed:
      filled.length > 0 && filled.every((url, index) => getLinkError(url) || (results[index]?.ok === false && !results[index].isTemporary)),
  };
}

export default function AssessmentFormSections({
  formData,
  linkEntries,
  questionBlocks,
  passages,
  linkChecks,
  undo,
  errors,
  hasSubmitted,
  isProcessing,
  onInputChange,
  onFieldBlur,
  onToggleDirective,
  onLinkChange,
  onAddLink,
  onRemoveLink,
  onBlockChange,
  onBlockBlur,
  onAddBlock,
  onDuplicateBlock,
  onMoveBlock,
  onRemoveBlock,
  onAddPassage,
  onPassageChange,
  onPassageBlur,
  onMovePassage,
  onRemovePassage,
  onUseSuggestion,
  onCancel,
  onSubmit,
  topSlot,
  /** From `useMarkingChoices`. */
  markingChoices,
  /** `{ name, endsAtClose }` of the institute it is for, or null when it is private. */
  institute = null,
  /** Whether a manager decides the title, attempts and times, and this teacher only the questions. */
  isAssigned = false,
  /** A button beside Cancel and Submit. */
  extraAction,
  titlePlaceholder,
  submitIcon,
  submitLabel,
  submittingLabel,
}) {
  const { analysis, isChecking, unchecked, pdfs, hasPdf, allFailed } = readLinkChecks(formData.externalLinks, linkChecks);
  const summary = computeAssessmentSummary({}, questionBlocks);
  useOnlyMarkingSet({ questionBlocks, choices: markingChoices, onChange: onBlockChange });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {topSlot}

      <AssessmentBlueprintSummary
        formData={formData}
        questionBlocks={questionBlocks}
        passages={passages}
        errors={errors}
        hasSubmitted={hasSubmitted}
      />

      <AssessmentMetadataCard
        title={formData.title}
        maxAttempts={formData.maxAttempts}
        prompt={formData.prompt}
        errors={errors}
        onChange={onInputChange}
        onBlur={onFieldBlur}
        onToggleDirective={onToggleDirective}
        disabled={isProcessing}
        isAssigned={isAssigned}
        titlePlaceholder={titlePlaceholder}
      />

      <AssessmentScheduleCard
        formData={formData}
        totalSeconds={summary.totalDurationSeconds}
        institute={institute}
        errors={errors}
        onChange={onInputChange}
        onBlur={onFieldBlur}
        disabled={isProcessing || isAssigned}
      />

      <AssessmentExternalLinks
        linkEntries={linkEntries}
        linkChecks={linkChecks}
        hasNothingToRead={allFailed && !hasInstructions(formData.prompt, questionBlocks)}
        errors={errors}
        onLinkChange={onLinkChange}
        onAddLink={onAddLink}
        onRemoveLink={onRemoveLink}
        onBlur={onFieldBlur}
        disabled={isProcessing}
      />

      <SuggestedQuestions
        analysis={analysis}
        uncheckedCount={unchecked.length}
        isChecking={isChecking}
        questionCount={summary.totalQuestions}
        onAnalyse={() => linkChecks.checkAll(unchecked)}
        onUse={onUseSuggestion}
        disabled={isProcessing}
      />

      <QuestionBlockList
        questionBlocks={questionBlocks}
        passages={passages}
        hasPdfLink={hasPdf}
        pdfs={pdfs}
        markingChoices={markingChoices}
        errors={errors}
        onChange={onBlockChange}
        onBlur={onBlockBlur}
        onAddBlock={onAddBlock}
        onDuplicateBlock={onDuplicateBlock}
        onMoveBlock={onMoveBlock}
        onRemoveBlock={onRemoveBlock}
        onAddPassage={onAddPassage}
        onPassageChange={onPassageChange}
        onPassageBlur={onPassageBlur}
        onMovePassage={onMovePassage}
        onRemovePassage={onRemovePassage}
        disabled={isProcessing}
      />

      <LongAnswerRelease
        questionBlocks={questionBlocks}
        value={formData.longAnswerRelease}
        onChange={onInputChange}
        disabled={isProcessing}
      />

      <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4">
        {extraAction}
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={isProcessing}
          className="w-full sm:w-auto"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isProcessing}
          className="w-full sm:w-auto"
        >
          {submitIcon}
          <span>{isProcessing ? submittingLabel : submitLabel}</span>
        </Button>
      </div>
      <UndoNotice undo={undo} />
    </form>
  );
}
