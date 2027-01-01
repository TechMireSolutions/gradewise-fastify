import { useEffect, useRef, useState } from "react";
import { replaceQuestionApi } from "@/features/assessments/api.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import {
  MAX_QUESTIONS,
  createBlankQuestion,
  getMaxOptions,
  getPaperBody,
  getTypeFields,
  normalizeLoadedQuestions,
  renameInAnswer,
} from "../paperModalHelpers.js";
import { getEndOfGroup, isAboutPassage } from "../paperPassages.js";
import { insertQuestion, moveQuestion, withIds } from "../questionOrder.js";

/** Every change the paper editor makes to the questions. `onChange` takes a list or a function of the last one. */
export default function useQuestionEditor({ questions, passages, onChange, language, assessmentId, t }) {
  /** The last question that was deleted or replaced, until something else changes. */
  const [undoable, setUndoable] = useState(null);
  const [replacingId, setReplacingId] = useState(null);
  const [failure, setFailure] = useState(null);
  const listRef = useRef(null);
  /** The control to focus once the change is on screen: `{ id, action }`. */
  const focusRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!focusRef.current) return;
    const { id, action } = focusRef.current;
    focusRef.current = null;
    // A replacement arrives later: it must not interrupt someone typing elsewhere.
    if (action === "undo" && document.activeElement?.matches("input, textarea, select")) return;
    const area = id ? listRef.current?.querySelector(`[data-question="${id}"]`) : listRef.current;
    const control = area?.querySelector(`[data-action="${action}"]:not(:disabled)`) ?? area?.querySelector("textarea");
    control?.focus();
  }, [questions, undoable]);

  const change = (next) => {
    setUndoable(null);
    setFailure(null);
    onChange(next);
  };
  const update = (index, patch) => {
    change(questions.map((question, i) => (i === index ? { ...question, ...patch } : question)));
  };
  const insert = (index, question) => {
    if (questions.length >= MAX_QUESTIONS) return;
    const [added] = withIds([question]);
    focusRef.current = { id: added.id, action: "text" };
    change(insertQuestion(questions, index, added));
  };

  const replaceQuestion = async (index) => {
    const old = questions[index];
    const passage = passages[old.passage];
    if (passage && !passage.text.trim()) {
      setFailure({ id: old.id, message: t("needPassageText") });
      return;
    }
    setReplacingId(old.id);
    setFailure(null);
    try {
      const { data } = await replaceQuestionApi(assessmentId, {
        questionType: old.questionType,
        blockId: old.blockId,
        language,
        existing: questions.map((question) => question.questionText).filter((text) => text.trim()),
        ...(passage && { passage: { title: passage.title.trim() || null, text: passage.text } }),
      });
      if (!isMountedRef.current) return;
      const [loaded] = normalizeLoadedQuestions([data.data], null, language);
      const fresh = { ...loaded, id: old.id, marks: old.marks, ...(isAboutPassage(old) && { passage: old.passage }) };
      focusRef.current = { id: null, action: "undo" };
      onChange((current) => current.map((question) => (question.id === old.id ? fresh : question)));
      setUndoable({ kind: "replaced", question: old });
    } catch (err) {
      if (isMountedRef.current) {
        setFailure({ id: old.id, message: getErrorMessage(err, "The question could not be replaced.") });
      }
    } finally {
      if (isMountedRef.current) setReplacingId(null);
    }
  };

  const undo = () => {
    const { kind, index, question } = undoable;
    focusRef.current = { id: question.id, action: "text" };
    change(
      kind === "deleted"
        ? insertQuestion(questions, index, question)
        : questions.map((current) => (current.id === question.id ? question : current))
    );
  };

  return {
    questions,
    listRef,
    update,
    canAdd: questions.length < MAX_QUESTIONS,
    /** Whether the undo bar belongs above the question at `index`. */
    isUndoAt: (index) =>
      undoable?.kind === "deleted" ? undoable.index === index : undoable?.question.id === questions[index]?.id && Boolean(undoable),
    undoable,
    undo,
    replacingId,
    failure,
    replaceQuestion,
    changeType: (index, questionType) =>
      update(index, { questionType, ...getTypeFields(questionType, questions[index], language) }),
    changeOption: (index, optionIndex, value) => {
      const { options } = questions[index];
      update(index, {
        options: options.map((option, i) => (i === optionIndex ? value : option)),
        // The answer is stored as the text of its choice, so it is edited with it.
        correctAnswer: renameInAnswer(questions[index], options[optionIndex], value),
      });
    },
    addOption: (index) => {
      const { options, questionType } = questions[index];
      if (options.length < getMaxOptions(questionType)) update(index, { options: [...options, ""] });
    },
    removeOption: (index, optionIndex) => {
      const { options, questionType, correctAnswer } = questions[index];
      if (options.length <= 2) return;
      // The word of a blank stays its answer after leaving the word bank.
      const keepsAnswer = getPaperBody(questionType) === "gap";
      update(index, {
        options: options.filter((_, i) => i !== optionIndex),
        correctAnswer: keepsAnswer ? correctAnswer : renameInAnswer(questions[index], options[optionIndex], ""),
      });
    },
    /** `place` is the passage it is about, or null. */
    addQuestion: (place) => insert(getEndOfGroup(questions, place), { ...createBlankQuestion(), ...(place !== null && { passage: place }) }),
    duplicateQuestion: (index) => insert(index + 1, { ...questions[index], id: undefined }),
    moveQuestion: (index, direction) => {
      focusRef.current = { id: questions[index].id, action: direction < 0 ? "up" : "down" };
      change(moveQuestion(questions, index, direction));
    },
    removeQuestion: (index) => {
      if (questions.length <= 1) return;
      focusRef.current = { id: null, action: "undo" };
      change(questions.filter((_, i) => i !== index));
      setUndoable({ kind: "deleted", index, question: questions[index] });
    },
  };
}
