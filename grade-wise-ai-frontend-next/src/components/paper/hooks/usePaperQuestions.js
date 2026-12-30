import { useState } from "react";
import { buildMatchingAnswerMap } from "@/utils/matchingColumns.js";
import {
  OPTION_LETTERS,
  createBlankQuestion,
  createDefaultOptions,
  getCompleteRows,
  getEditableRows,
} from "../paperModalHelpers.js";

/** The paper editor's working copy of the questions, and every change to it. */
export default function usePaperQuestions({ questions, onChangeQuestions, onSaveAndDownload, language }) {
  const [questionList, setQuestionList] = useState(() => {
    if (questions && questions.length > 0) return JSON.parse(JSON.stringify(questions));
    return [createBlankQuestion(1)];
  });

  const updateQuestions = (updated) => {
    setQuestionList(updated);
    if (typeof onChangeQuestions === "function") {
      onChangeQuestions(updated);
    }
  };

  const updateQuestion = (idx, patch) => {
    updateQuestions(questionList.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const changeType = (idx, type) => {
    const current = questionList[idx];
    let options = current.options;

    let matchingFields = {};
    if (type === "multiple_choice" && (!options || options.length < 2)) {
      options = createDefaultOptions();
    } else if (type === "true_false") {
      options = ["True", "False"];
    } else if (type === "matching") {
      options = undefined;
      const { leftItems, rightItems } = getEditableRows(current, language);
      matchingFields = {
        leftItems,
        rightItems,
        correctAnswer: buildMatchingAnswerMap(leftItems, rightItems),
      };
    } else if (["short_answer", "fill_in_the_blank"].includes(type)) {
      options = undefined;
    }

    updateQuestion(idx, { questionType: type, options, ...matchingFields });
  };

  const changeMarks = (idx, marksVal) => {
    updateQuestion(idx, { marks: Math.max(0.5, Number(marksVal) || 1) });
  };

  const changeOption = (qIdx, optIdx, optVal) => {
    const options = [...(questionList[qIdx].options || [])];
    options[optIdx] = optVal;
    updateQuestion(qIdx, { options });
  };

  const addOption = (qIdx) => {
    const options = questionList[qIdx].options || [];
    if (options.length >= 8) return;
    updateQuestion(qIdx, { options: [...options, `Option ${OPTION_LETTERS[options.length]}`] });
  };

  const removeOption = (qIdx, optIdx) => {
    const options = questionList[qIdx].options || [];
    if (options.length <= 2) return;
    updateQuestion(qIdx, { options: options.filter((_, i) => i !== optIdx) });
  };

  const addQuestion = () => {
    updateQuestions([...questionList, createBlankQuestion(questionList.length + 1)]);
  };

  const removeQuestion = (idx) => {
    if (questionList.length <= 1) return;
    const next = questionList.filter((_, i) => i !== idx).map((q, i) => ({
      ...q,
      questionNumber: i + 1,
    }));
    updateQuestions(next);
  };

  const totalMarks = questionList.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

  const submit = () => {
    // Sanitize question numbers and text
    const sanitized = questionList.map((q, i) => {
      const base = {
        questionNumber: i + 1,
        questionText: q.questionText?.trim() || `Question ${i + 1}`,
        questionType: q.questionType || "multiple_choice",
        marks: Number(q.marks) || 1,
      };
      if (q.questionType === "matching") {
        const { leftItems, rightItems } = getCompleteRows(q, language);
        return { ...base, leftItems, rightItems, correctAnswer: buildMatchingAnswerMap(leftItems, rightItems) };
      }
      const hasOptions = q.questionType === "multiple_choice" || q.questionType === "true_false";
      return {
        ...base,
        options: hasOptions
          ? (q.options || []).map((o) => String(o).trim()).filter(Boolean)
          : undefined,
      };
    });

    if (typeof onSaveAndDownload === "function") {
      onSaveAndDownload(sanitized);
    }
  };

  return {
    questionList,
    totalMarks,
    updateQuestion,
    changeType,
    changeMarks,
    changeOption,
    addOption,
    removeOption,
    addQuestion,
    removeQuestion,
    submit,
  };
}
