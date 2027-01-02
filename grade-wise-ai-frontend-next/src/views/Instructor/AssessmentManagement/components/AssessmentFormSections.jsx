import { Button } from "@/components/ui/index.js";
import AssessmentFormBar from "./AssessmentFormBar.jsx";
import AssessmentBlueprintSummary from "./AssessmentBlueprintSummary.jsx";
import AssessmentMetadataCard from "./AssessmentMetadataCard.jsx";
import AssessmentScheduleCard from "./AssessmentScheduleCard.jsx";
import AssessmentSourceCard from "./AssessmentSourceCard.jsx";
import LongAnswerRelease from "./LongAnswerRelease.jsx";
import QuestionBlockList from "./QuestionBlockList.jsx";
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

/**
 * Enter in a field must not create an assessment that is still being filled in. Buttons keep their Enter, and so do
 * the dialogs: React passes their events on to this form. On a touch screen it closes the keyboard, as people expect.
 */
function ignoreEnterInFields(event) {
  if (event.key !== "Enter" || event.nativeEvent?.isComposing) return;
  if (!event.target.matches("input") || event.target.form !== event.currentTarget) return;
  event.preventDefault();
  if (window.matchMedia("(pointer: coarse)").matches) event.target.blur();
}

export default function AssessmentFormSections({
  formData,
  linkEntries,
  questionBlocks,
  blockViews,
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
  onBlockViewChange,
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
  /** Asks who a new assessment is for, below the title. */
  audienceField,
  /** Templates to start the question blocks from. */
  templates,
  /** From `useMarkingChoices`. */
  markingChoices,
  /** `{ name, endsAtClose }` of the institute it is for, or null when it is private. */
  institute = null,
  /** Whether a manager decides the title, attempts and times, and this teacher only the questions. */
  isAssigned = false,
  /** Buttons beside Cancel. */
  extraAction,
  /** Shown in the bar, such as the state of the draft. */
  status,
  titlePlaceholder,
  submitIcon,
  submitLabel,
  submittingLabel,
}) {
  const { analysis, isChecking, unchecked, pdfs, hasPdf, allFailed } = readLinkChecks(formData.externalLinks, linkChecks);
  const summary = computeAssessmentSummary({}, questionBlocks);
  useOnlyMarkingSet({ questionBlocks, choices: markingChoices, onChange: onBlockChange });
  return (
    <form onSubmit={onSubmit} onKeyDown={ignoreEnterInFields} noValidate className="space-y-6">
      {/* A field that gets the focus with Tab stops above the bar, not behind it. */}
      <div className="space-y-6 [&_:is(a,button,input,select,textarea)]:scroll-mb-28">
        <AssessmentMetadataCard
          title={formData.title}
          error={errors.title}
          onChange={onInputChange}
          onBlur={onFieldBlur}
          disabled={isProcessing || isAssigned}
          titlePlaceholder={titlePlaceholder}
        >
          {audienceField}
        </AssessmentMetadataCard>

        <AssessmentSourceCard
          prompt={formData.prompt}
          errors={errors}
          onChange={onInputChange}
          onBlur={onFieldBlur}
          onToggleDirective={onToggleDirective}
          linkEntries={linkEntries}
          linkChecks={linkChecks}
          hasNothingToRead={allFailed && !hasInstructions(formData.prompt, questionBlocks)}
          onLinkChange={onLinkChange}
          onAddLink={onAddLink}
          onRemoveLink={onRemoveLink}
          disabled={isProcessing}
        />

        {templates}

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
          blockViews={blockViews}
          onBlockViewChange={onBlockViewChange}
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

        <AssessmentScheduleCard
          formData={formData}
          totalSeconds={summary.totalDurationSeconds}
          institute={institute}
          errors={errors}
          onChange={onInputChange}
          onBlur={onFieldBlur}
          disabled={isProcessing || isAssigned}
        />

        <LongAnswerRelease
          questionBlocks={questionBlocks}
          value={formData.longAnswerRelease}
          onChange={onInputChange}
          disabled={isProcessing}
        />

        <AssessmentBlueprintSummary formData={formData} questionBlocks={questionBlocks} />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {extraAction}
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isProcessing} className="w-full sm:w-auto">
            Cancel
          </Button>
        </div>
      </div>

      <AssessmentFormBar
        summary={summary}
        errors={errors}
        hasSubmitted={hasSubmitted}
        status={status}
        undo={undo}
        isProcessing={isProcessing}
        submitIcon={submitIcon}
        submitLabel={submitLabel}
        submittingLabel={submittingLabel}
      />
    </form>
  );
}
