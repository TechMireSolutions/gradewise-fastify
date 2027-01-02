"use client";

import { FiAlertCircle, FiList, FiPlus } from "react-icons/fi";
import { Button } from "@/components/ui/index.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { PASSAGE_LIMITS } from "@/config/passages.js";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { groupBlocks } from "../utils/passages.js";
import AddBlockBar from "./AddBlockBar.jsx";
import FormSectionCard from "./FormSectionCard.jsx";
import PassageCard from "./PassageCard.jsx";
import QuestionBlockCard from "./QuestionBlockCard.jsx";

/** The question blocks, and after them the passages, each with the blocks about it. */
export default function QuestionBlockList({
  questionBlocks = [],
  /** From `useBlockViews`. */
  blockViews = {},
  onBlockViewChange,
  passages = [],
  hasPdfLink = false,
  pdfs = [],
  markingChoices,
  errors = {},
  onChange,
  onBlur,
  onAddBlock,
  onDuplicateBlock,
  onMoveBlock,
  onRemoveBlock,
  onAddPassage,
  onPassageChange,
  onPassageBlur,
  onMovePassage,
  onRemovePassage,
  disabled = false,
}) {
  const allCollapsed = questionBlocks.every(({ id }) => blockViews[id]?.isCollapsed);
  const canAddMore = questionBlocks.length < ASSESSMENT_LIMITS.MAX_BLOCKS;
  const { plain, groups } = groupBlocks(questionBlocks, passages);

  const renderBlocks = (list) =>
    list.map(({ block, index }, place) => (
      <QuestionBlockCard
        key={block.id}
        block={block}
        view={blockViews[block.id]}
        onViewChange={onBlockViewChange}
        index={index}
        isFirst={place === 0}
        isLast={place === list.length - 1}
        canRemove={questionBlocks.length > ASSESSMENT_LIMITS.MIN_BLOCKS}
        canDuplicate={canAddMore}
        hasPdfLink={hasPdfLink}
        pdfs={pdfs}
        markingChoices={markingChoices}
        errors={errors}
        onChange={onChange}
        onBlur={onBlur}
        onDuplicate={onDuplicateBlock}
        onMove={onMoveBlock}
        onRemove={onRemoveBlock}
        disabled={disabled}
      />
    ));

  return (
    <FormSectionCard
      id="question-blocks-title"
      focusId="questionBlocks"
      icon={FiList}
      title="Question Blocks"
      description="Block times add up to the exam's total, which students can spend on any question."
      padding="p-3 sm:p-8"
      actions={
        <>
          <StatusBadge variant="neutral">
            {questionBlocks.length} / {ASSESSMENT_LIMITS.MAX_BLOCKS} Blocks
          </StatusBadge>
          {questionBlocks.length > 1 && (
            <button
              type="button"
              onClick={() => onBlockViewChange(questionBlocks.map(({ id }) => id), { isCollapsed: !allCollapsed })}
              className={cn(btnSm.secondary, focusRing)}
            >
              {allCollapsed ? "Expand all" : "Collapse all"}
            </button>
          )}
        </>
      }
    >
      {errors.questionBlocks && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-700 dark:text-red-400"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.questionBlocks}</span>
        </p>
      )}

      {plain.length > 0 && <div className="space-y-3 sm:space-y-4">{renderBlocks(plain)}</div>}
      <AddBlockBar label="Add a question block" canAdd={canAddMore} onAdd={(type) => onAddBlock(type)} disabled={disabled} />

      {groups.map(({ passage, blocks }, index) => (
        <PassageCard
          key={passage.id}
          passage={passage}
          index={index}
          blocks={blocks.map(({ block }) => block)}
          isLast={index === groups.length - 1}
          canAddBlock={canAddMore}
          errors={errors}
          hasPdfLink={hasPdfLink}
          pdfs={pdfs}
          onChange={onPassageChange}
          onBlur={onPassageBlur}
          onMove={onMovePassage}
          onRemove={onRemovePassage}
          onAddBlock={onAddBlock}
          disabled={disabled}
        >
          {renderBlocks(blocks)}
        </PassageCard>
      ))}

      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-input/60 p-4 @md:flex-row @md:items-center @md:justify-between">
        <p className="max-w-prose text-sm text-muted-foreground text-pretty">
          A passage is a text with several questions about it, such as a story, an ayah or a case. Students see it beside each of its questions.
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onAddPassage}
          disabled={disabled || !canAddMore || passages.length >= PASSAGE_LIMITS.MAX_PASSAGES}
          className="shrink-0"
        >
          <FiPlus aria-hidden="true" />
          Add passage
        </Button>
      </div>
    </FormSectionCard>
  );
}
