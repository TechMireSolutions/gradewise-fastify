import { useCallback, useState } from "react";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { changeBlockField, settleBlockField } from "../utils/assessmentFormValues.js";
import { focusBlock, focusField } from "../utils/focusField.js";
import { arrangeBlocks } from "../utils/passages.js";
import { createBlockForType, findSizeByField, getTypeMeta } from "../utils/questionBlockTypes.js";
import { createUniqueId } from "../utils/uniqueId.js";
import usePassages from "./usePassages.js";

/** The id of each block field's input, which is also its key in the validation errors. */
const FIELD_ID_PREFIX = {
  durationPerQuestion: "duration",
  marking: "criteria",
};

/**
 * The question blocks of the assessment form and the passages that some are about, as
 * `{ questionBlocks, passages }` in `content`. `onEdit` runs when they no longer match a template.
 */
export default function useQuestionBlocks({ markTouched, onEdit, offerUndo }) {
  const [content, setContent] = useState(() => ({ questionBlocks: [createBlockForType()], passages: [] }));
  const { questionBlocks } = content;
  const canAdd = questionBlocks.length < ASSESSMENT_LIMITS.MAX_BLOCKS;

  const editContent = useCallback(
    (edit) => {
      onEdit();
      setContent(edit);
    },
    [onEdit]
  );
  const editBlocks = useCallback(
    (edit) => editContent((prev) => ({ ...prev, questionBlocks: edit(prev.questionBlocks) })),
    [editContent]
  );
  const passageActions = usePassages({ content, editContent, setContent, markTouched, offerUndo });

  const changeBlock = useCallback(
    (index, field, value) =>
      editBlocks((prev) => prev.map((block, i) => (i === index ? changeBlockField(block, field, value) : block))),
    [editBlocks]
  );

  const settleBlock = useCallback(
    (index, field) => {
      markTouched(`${FIELD_ID_PREFIX[field] ?? findSizeByField(field)?.inputId ?? field}-${index}`);
      setContent((prev) => ({
        ...prev,
        questionBlocks: prev.questionBlocks.map((block, i) => (i === index ? settleBlockField(block, field) : block)),
      }));
    },
    [markTouched]
  );

  const insertBlock = (index, block) => {
    if (!canAdd) return;
    editBlocks((prev) => prev.toSpliced(index, 0, block));
    focusField(`questionType-${index}`);
  };
  /** Adds a block after the others of its passage, or after the others without one. */
  const addBlock = (type, passage = null) => {
    const last = questionBlocks.findLastIndex((block) => (block.passage ?? null) === passage);
    insertBlock(last + 1, { ...createBlockForType(type), passage });
  };
  const duplicateBlock = (index) => insertBlock(index + 1, { ...questionBlocks[index], id: createUniqueId("block") });

  /** Puts other blocks in place of those without a passage. */
  const replacePlainBlocks = (blocks, message) => {
    const previous = content;
    editBlocks((prev) => [...blocks, ...prev.filter(({ passage }) => passage)]);
    focusField("questionBlocks");
    offerUndo(message, () => {
      editContent(() => previous);
      focusField("questionBlocks");
    });
  };

  const moveBlock = (index, direction) => {
    const target = index + direction;
    // A block stays with its passage.
    if ((questionBlocks[target]?.passage ?? null) !== (questionBlocks[index].passage ?? null)) return;
    if (!questionBlocks[target]) return;
    editBlocks((prev) => prev.with(index, prev[target]).with(target, prev[index]));
    focusBlock(target);
  };

  const removeBlock = (index) => {
    if (questionBlocks.length <= ASSESSMENT_LIMITS.MIN_BLOCKS) return;
    const removed = questionBlocks[index];
    editBlocks((prev) => prev.filter((block) => block.id !== removed.id));
    focusBlock(Math.min(index, questionBlocks.length - 2));
    offerUndo(`Block ${index + 1} (${getTypeMeta(removed.questionType).label}) removed.`, () => {
      // Only the block comes back, so what was changed since then stays.
      editContent((prev) => {
        if (prev.questionBlocks.length >= ASSESSMENT_LIMITS.MAX_BLOCKS) return prev;
        return { ...prev, questionBlocks: arrangeBlocks(prev.questionBlocks.toSpliced(index, 0, removed), prev.passages) };
      });
      focusBlock(index);
    });
  };

  return {
    content,
    setContent,
    changeBlock,
    settleBlock,
    addBlock,
    duplicateBlock,
    replacePlainBlocks,
    moveBlock,
    removeBlock,
    ...passageActions,
  };
}
