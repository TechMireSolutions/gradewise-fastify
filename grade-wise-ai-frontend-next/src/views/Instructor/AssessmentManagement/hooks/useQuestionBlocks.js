import { useCallback, useState } from "react";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { changeBlockField, settleBlockField } from "../utils/assessmentFormValues.js";
import { focusBlock, focusField } from "../utils/focusField.js";
import { createBlockForType, getTypeMeta } from "../utils/questionBlockTypes.js";
import { createUniqueId } from "../utils/uniqueId.js";

/** The id of each block field's input, which is also its key in the validation errors. */
const FIELD_ID_PREFIX = {
  durationPerQuestion: "duration",
  numOptions: "options",
  leftCount: "left-count",
  marking: "criteria",
};

/** The question blocks of the assessment form. `onEdit` runs when they no longer match a template. */
export default function useQuestionBlocks({ markTouched, onEdit, offerUndo }) {
  const [questionBlocks, setQuestionBlocks] = useState(() => [createBlockForType("multiple_choice")]);
  const canAdd = questionBlocks.length < ASSESSMENT_LIMITS.MAX_BLOCKS;

  const editBlocks = useCallback(
    (edit) => {
      onEdit();
      setQuestionBlocks(edit);
    },
    [onEdit]
  );

  const changeBlock = useCallback(
    (index, field, value) =>
      editBlocks((prev) => prev.map((block, i) => (i === index ? changeBlockField(block, field, value) : block))),
    [editBlocks]
  );

  const settleBlock = useCallback(
    (index, field) => {
      markTouched(`${FIELD_ID_PREFIX[field] ?? field}-${index}`);
      setQuestionBlocks((prev) => prev.map((block, i) => (i === index ? settleBlockField(block, field) : block)));
    },
    [markTouched]
  );

  const insertBlock = (index, block) => {
    if (!canAdd) return;
    editBlocks((prev) => prev.toSpliced(index, 0, block));
    focusField(`questionType-${index}`);
  };
  const addBlock = (type) => insertBlock(questionBlocks.length, createBlockForType(type));
  const duplicateBlock = (index) => insertBlock(index + 1, { ...questionBlocks[index], id: createUniqueId("block") });

  /** Puts other blocks in place of all of them. */
  const replaceBlocks = (blocks, message) => {
    const previous = questionBlocks;
    editBlocks(() => blocks);
    focusField("questionBlocks");
    offerUndo(message, () => {
      editBlocks(() => previous);
      focusField("questionBlocks");
    });
  };

  const moveBlock = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= questionBlocks.length) return;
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
      editBlocks((prev) => (prev.length < ASSESSMENT_LIMITS.MAX_BLOCKS ? prev.toSpliced(index, 0, removed) : prev));
      focusBlock(index);
    });
  };

  return {
    questionBlocks,
    setQuestionBlocks,
    changeBlock,
    settleBlock,
    addBlock,
    duplicateBlock,
    replaceBlocks,
    moveBlock,
    removeBlock,
  };
}
