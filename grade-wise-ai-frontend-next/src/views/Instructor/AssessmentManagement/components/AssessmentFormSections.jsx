"use client";

import { Button } from "@/components/ui/index.js";
import AssessmentBlueprintSummary from "./AssessmentBlueprintSummary.jsx";
import AssessmentMetadataCard from "./AssessmentMetadataCard.jsx";
import AssessmentExternalLinks from "./AssessmentExternalLinks.jsx";
import QuestionBlockList from "./QuestionBlockList.jsx";
import { hasPdfLink } from "../utils/assessmentBuilderUtils.js";

export default function AssessmentFormSections({
  formData,
  linkEntries,
  questionBlocks,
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
  onCancel,
  onSubmit,
  topSlot,
  titlePlaceholder,
  submitIcon,
  submitLabel,
  submittingLabel,
}) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {topSlot}

      <AssessmentBlueprintSummary
        formData={formData}
        questionBlocks={questionBlocks}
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
        titlePlaceholder={titlePlaceholder}
      />

      <AssessmentExternalLinks
        externalLinks={formData.externalLinks}
        linkEntries={linkEntries}
        errors={errors}
        onLinkChange={onLinkChange}
        onAddLink={onAddLink}
        onRemoveLink={onRemoveLink}
        onBlur={onFieldBlur}
        disabled={isProcessing}
      />

      <QuestionBlockList
        questionBlocks={questionBlocks}
        hasPdfLink={hasPdfLink(formData.externalLinks)}
        errors={errors}
        onChange={onBlockChange}
        onBlur={onBlockBlur}
        onAddBlock={onAddBlock}
        onDuplicateBlock={onDuplicateBlock}
        onMoveBlock={onMoveBlock}
        onRemoveBlock={onRemoveBlock}
        disabled={isProcessing}
      />

      <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4">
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
          className="w-full sm:w-auto shadow-lg shadow-indigo-500/20"
        >
          {submitIcon}
          <span>{isProcessing ? submittingLabel : submitLabel}</span>
        </Button>
      </div>
    </form>
  );
}
