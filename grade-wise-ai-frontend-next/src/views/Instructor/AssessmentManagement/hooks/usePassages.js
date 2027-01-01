import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { PASSAGE_LIMITS } from "@/config/passages.js";
import { focusField } from "../utils/focusField.js";
import { arrangeBlocks, makePassageEntry, settlePassageField } from "../utils/passages.js";
import { createBlockForType } from "../utils/questionBlockTypes.js";

/** "pageFrom" becomes "passagePageFrom", the first part of the input's id. */
const toInputName = (field) => `passage${field.charAt(0).toUpperCase()}${field.slice(1)}`;
const focusPassage = (index) => focusField(`passage-${index}`);

/** What can be done with the passages in `content`. See `useQuestionBlocks`. */
export default function usePassages({ content, editContent, setContent, markTouched, offerUndo }) {
  const { passages, questionBlocks } = content;
  const edit = (change, index) => (prev) => ({ ...prev, passages: prev.passages.map((passage, i) => (i === index ? change(passage) : passage)) });

  const addPassage = () => {
    if (passages.length >= PASSAGE_LIMITS.MAX_PASSAGES || questionBlocks.length >= ASSESSMENT_LIMITS.MAX_BLOCKS) return;
    const passage = makePassageEntry();
    editContent((prev) => ({
      passages: [...prev.passages, passage],
      questionBlocks: [...prev.questionBlocks, { ...createBlockForType(), passage: passage.id }],
    }));
    focusPassage(passages.length);
  };

  const movePassage = (index, direction) => {
    const target = index + direction;
    if (!passages[target]) return;
    editContent((prev) => {
      const moved = prev.passages.with(index, prev.passages[target]).with(target, prev.passages[index]);
      return { passages: moved, questionBlocks: arrangeBlocks(prev.questionBlocks, moved) };
    });
    focusPassage(target);
  };

  const removePassage = (index) => {
    const removed = passages[index];
    const own = questionBlocks.filter(({ passage }) => passage === removed.id);
    // An assessment has at least one block.
    const filler = own.length === questionBlocks.length ? [createBlockForType()] : [];
    editContent((prev) => ({
      passages: prev.passages.filter(({ id }) => id !== removed.id),
      questionBlocks: [...prev.questionBlocks.filter(({ passage }) => passage !== removed.id), ...filler],
    }));
    focusField("questionBlocks");
    offerUndo(`Passage ${index + 1} and its questions removed.`, () => {
      // Only the passage and its blocks come back, so what was changed since then stays.
      editContent((prev) => {
        const restored = prev.passages.toSpliced(index, 0, removed);
        const others = prev.questionBlocks.filter(({ id }) => id !== filler[0]?.id);
        return { passages: restored, questionBlocks: arrangeBlocks([...others, ...own], restored) };
      });
      focusPassage(index);
    });
  };

  return {
    addPassage,
    movePassage,
    removePassage,
    changePassage: (index, field, value) => editContent(edit((passage) => ({ ...passage, [field]: value }), index)),
    settlePassage: (index, field) => {
      markTouched(`${toInputName(field)}-${index}`);
      setContent(edit((passage) => settlePassageField(passage, field), index));
    },
  };
}
