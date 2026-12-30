import { useCallback, useState } from "react";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { createBlockForType, createUniqueId } from "../utils/assessmentBuilderUtils.js";
import { changeBlockField, settleBlockField } from "../utils/assessmentFormValues.js";

/** The id of each block field's input, which is also its key in the validation errors. */
const FIELD_ID_PREFIX = {
  durationPerQuestion: "duration",
  numOptions: "options",
  leftCount: "left-count",
};

/** The question blocks of the assessment form. Any edit means they no longer match a preset. */
export default function useQuestionBlocks({ markTouched }) {
  const [questionBlocks, setQuestionBlocks] = useState(() => [createBlockForType("multiple_choice")]);
  const [activePreset, setActivePreset] = useState(null);

  const replaceBlocks = useCallback((blocks, preset = null) => {
    setQuestionBlocks(blocks);
    setActivePreset(preset);
  }, []);

  const editBlocks = useCallback((edit) => {
    setActivePreset(null);
    setQuestionBlocks(edit);
  }, []);

  const changeBlock = useCallback(
    (index, field, value) =>
      editBlocks((prev) =>
        prev.map((block, i) => (i === index ? changeBlockField(block, field, value) : block))
      ),
    [editBlocks]
  );

  const settleBlock = useCallback(
    (index, field) => {
      markTouched(`${FIELD_ID_PREFIX[field] ?? field}-${index}`);
      setQuestionBlocks((prev) =>
        prev.map((block, i) => (i === index ? settleBlockField(block, field) : block))
      );
    },
    [markTouched]
  );

  const addBlock = useCallback(
    (type = "multiple_choice") =>
      editBlocks((prev) =>
        prev.length >= ASSESSMENT_LIMITS.MAX_BLOCKS ? prev : [...prev, createBlockForType(type)]
      ),
    [editBlocks]
  );

  const duplicateBlock = useCallback(
    (index) =>
      editBlocks((prev) => {
        const source = prev[index];
        if (!source || prev.length >= ASSESSMENT_LIMITS.MAX_BLOCKS) return prev;
        return prev.toSpliced(index + 1, 0, { ...source, id: createUniqueId("block") });
      }),
    [editBlocks]
  );

  const moveBlock = useCallback(
    (index, direction) =>
      editBlocks((prev) => {
        const target = index + direction;
        if (target < 0 || target >= prev.length) return prev;
        return prev.with(index, prev[target]).with(target, prev[index]);
      }),
    [editBlocks]
  );

  const removeBlock = useCallback(
    (index) =>
      editBlocks((prev) =>
        prev.length <= ASSESSMENT_LIMITS.MIN_BLOCKS ? prev : prev.filter((_, i) => i !== index)
      ),
    [editBlocks]
  );

  return {
    questionBlocks,
    activePreset,
    replaceBlocks,
    changeBlock,
    settleBlock,
    addBlock,
    duplicateBlock,
    moveBlock,
    removeBlock,
  };
}
