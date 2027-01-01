import { DEFAULT_QUESTION_TYPE, findQuestionType } from "../../config/questionTypes/index.js";
import { parseSorting, parseTextList } from "../../config/questionTypes/answerLists.js";
import { splitBlankRuns } from "../../utils/blankSegments.js";
import { alignMatchingRows, buildMatchingAnswerMap, extractMatchingColumns } from "../../utils/matchingColumns.js";
import { getQuestionType } from "../../utils/questionTypes.js";
import { isAboutPassage } from "./paperPassages.js";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M"];
/** The most choices of one question. A word bank can hold the words of 10 blanks and some more. */
export const getMaxOptions = (type) => (getPaperBody(type) === "gap" ? 13 : 8);
export const MAX_EXTRA_ITEMS = 3;
const MAX_WORD_LIMIT = 3000;
/** As many as the server prints on one paper. */
export const MAX_QUESTIONS = 200;

/** How many words a question of `type` may ask for, or undefined when it has no limit. */
const getWordLimit = (type, question) => findQuestionType(type)?.getWordLimit?.(question);

/** The limit to print: a whole number that the server takes, or nothing when the field was emptied. */
function getPrintedWordLimit({ wordLimit }) {
  const words = Math.round(Number(wordLimit));
  return words > 0 ? { wordLimit: Math.min(words, MAX_WORD_LIMIT) } : {};
}

/** What is printed under a question of `type`: see `paper` in the question types. */
export const getPaperBody = (type) => findQuestionType(type)?.paper;

/** Fields that `type` needs and a question of another type may lack. */
export function getTypeFields(type, question = {}, language = "en") {
  const body = getPaperBody(type);
  if (body === "columns") {
    const rows = getEditableRows(question, language);
    return { options: undefined, wordLimit: undefined, ...rows, correctAnswer: buildMatchingAnswerMap(rows.leftItems, rows.rightItems) };
  }
  const noRows = { leftItems: undefined, rightItems: undefined, extraItems: undefined, wordLimit: getWordLimit(type, question) };
  if (body === "groups") return { ...noRows, options: undefined, leftItems: ["", "", ""], rightItems: ["", ""], correctAnswer: "[0,0,0]" };
  const choices = question.options?.length > 2 ? question.options : ["", "", "", ""];
  const options = { choices, checkboxes: choices, order: choices, true_false: ["True", "False"] }[body];
  return { ...noRows, options, correctAnswer: "" };
}

export const createBlankQuestion = (questionType = DEFAULT_QUESTION_TYPE, marks = 1) => ({
  questionText: "",
  questionType,
  marks,
  ...getTypeFields(questionType),
});

/**
 * A matching question's rows for editing, or three blank ones when it has none.
 * Rows already being edited are kept as they are, blanks included.
 */
export function getEditableRows(question, language) {
  const { leftItems, rightItems, extraItems } =
    question.leftItems?.length > 0 && question.rightItems?.length > 0
      ? question
      : alignMatchingRows(question, language);
  return {
    leftItems: leftItems.length > 0 ? leftItems : ["", "", ""],
    rightItems: rightItems.length > 0 ? rightItems : ["", "", ""],
    extraItems: extraItems ?? [],
  };
}

/**
 * While items to sort are edited, `correctAnswer` is a JSON list with the place of each item's group. So an item
 * stays in its group while either of them is renamed.
 */
export const getItemPlaces = ({ leftItems, correctAnswer }) => {
  const places = parseTextList(correctAnswer) ?? [];
  return leftItems.map((_, index) => Number(places[index]) || 0);
};

function getEditableSorting(question, language) {
  const { leftItems, rightItems } = extractMatchingColumns(question, language);
  const key = parseSorting(question.correct_answer ?? question.correctAnswer);
  const places = leftItems.map((item) => Math.max(0, rightItems.indexOf(key[item])));
  return { leftItems, rightItems, correctAnswer: JSON.stringify(places) };
}

/** The items and groups to print, and the group of each item: those that are filled in. */
function getCompleteSorting(question) {
  const places = getItemPlaces(question);
  const groups = question.rightItems.map((group) => group.trim());
  const sorted = question.leftItems.map((item, index) => [item.trim(), groups[places[index]]]).filter(([item, group]) => item && group);
  return { leftItems: sorted.map(([item]) => item), rightItems: groups.filter(Boolean), correctAnswer: JSON.stringify(Object.fromEntries(sorted)) };
}

/** The rows to print: those filled in on both sides. */
export function getCompleteRows(question, language) {
  const { leftItems, rightItems, extraItems } = getEditableRows(question, language);
  const pairs = leftItems
    .map((left, index) => [left.trim(), (rightItems[index] ?? "").trim()])
    .filter(([left, right]) => left && right);
  const extras = extraItems.map((item) => item.trim()).filter(Boolean);
  return {
    leftItems: pairs.map(([left]) => left),
    rightItems: pairs.map(([, right]) => right),
    ...(extras.length > 0 && { extraItems: extras }),
  };
}

/** A generated question's marks: its own, or those of the block it came from. */
function getLoadedMarks(question, questionType, assessment) {
  const block = assessment?.question_blocks?.find(
    (candidate) => (candidate.question_type || candidate.questionType) === questionType
  );
  return (
    Number(
      question.marks ??
        question.positive_marks ??
        question.positiveMarks ??
        block?.positive_marks ??
        block?.positiveMarks
    ) || 1
  );
}

function getLoadedOptions(question) {
  let { options } = question;
  if (typeof options === "string") {
    try {
      options = JSON.parse(options);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(options)) return [];
  return options.map((option) => (typeof option === "string" ? option : String(option?.text ?? option)));
}

/** The text of the correct choice, which may be stored as its text or as its letter. */
function getLoadedAnswer(question, options) {
  const answer = question.correct_answer ?? question.correctAnswer;
  if (answer === undefined || answer === null) return "";
  const text = (typeof answer === "object" ? JSON.stringify(answer) : String(answer)).trim();
  const sameText = options.find((option) => option.trim().toLowerCase() === text.toLowerCase());
  if (sameText !== undefined) return sameText;
  // Options may be translated while the answer is still "True" or "False".
  if (getPaperBody(getQuestionType(question)) === "true_false" && /^(?:true|false)$/i.test(text)) {
    return options[text.toLowerCase() === "true" ? 0 : 1] ?? text;
  }
  const letter = /^\(?([A-H])[.):]?$/i.exec(text)?.[1].toUpperCase();
  return (letter && options[OPTION_LETTERS.indexOf(letter)]) || text;
}

/** Between the answers of several blanks, in the editor. */
const ANSWER_SEPARATOR = " | ";

/** The answers of several blanks are stored as a JSON list and edited as "one | two". */
function toEditableAnswer(answer) {
  try {
    const list = JSON.parse(answer);
    return Array.isArray(list) ? list.join(ANSWER_SEPARATOR) : answer;
  } catch {
    return answer;
  }
}

function toStoredAnswer({ questionText, correctAnswer = "" }) {
  const answers = correctAnswer.split("|").map((answer) => answer.trim());
  return answers.length > 1 && answers.length === splitBlankRuns(questionText).blankCount
    ? JSON.stringify(answers)
    : correctAnswer.trim();
}

/** The right choices of a question that can have several. They are stored as a JSON list. */
export const getChosenOptions = ({ correctAnswer }) => parseTextList(correctAnswer) ?? [];

/** The stored answer with `option` added to the right choices, or taken out of them. */
export function toggleChosenOption(question, option) {
  const chosen = getChosenOptions(question);
  const isChosen = chosen.includes(option.trim());
  const next = question.options.map((text) => text.trim()).filter((text) => (text === option.trim() ? !isChosen : chosen.includes(text)));
  return next.length > 0 ? JSON.stringify([...new Set(next)]) : "";
}

/** The answer after one of the choices it names was changed from `before` to `after`, or removed with "". */
export const renameInAnswer = (question, before, after) => {
  const { questionType, correctAnswer = "" } = question;
  if (!before) return correctAnswer;
  if (getPaperBody(questionType) === "checkboxes") {
    const renamed = getChosenOptions(question).map((text) => (text === before.trim() ? after.trim() : text)).filter(Boolean);
    return renamed.length > 0 ? JSON.stringify(renamed) : "";
  }
  if (getPaperBody(questionType) !== "gap") return correctAnswer === before ? after : correctAnswer;
  return correctAnswer
    .split(ANSWER_SEPARATOR)
    .map((answer) => (answer === before ? after : answer))
    .join(ANSWER_SEPARATOR);
};

/** Generated questions as the editor and the paper use them. */
export function normalizeLoadedQuestions(loaded, assessment, language = "en") {
  return loaded.map((question) => {
    const questionType = getQuestionType(question) || DEFAULT_QUESTION_TYPE;
    const body = getPaperBody(questionType);
    const base = {
      questionText: String(question.question_text || question.questionText || ""),
      questionType,
      marks: getLoadedMarks(question, questionType, assessment),
      ...(findQuestionType(questionType)?.getWordLimit && { wordLimit: getWordLimit(questionType, question) }),
      ...((question.block_id ?? question.blockId) && { blockId: question.block_id ?? question.blockId }),
      ...(isAboutPassage(question) && { passage: question.passage }),
    };
    // The AI wrote fewer questions than asked: this one is left for the teacher to write.
    if (question.is_placeholder) return { ...base, ...createBlankQuestion(questionType, base.marks) };
    if (body === "columns") {
      return { ...base, ...getTypeFields(questionType, { ...question, ...alignMatchingRows(question, language) }, language) };
    }

    if (body === "gap") {
      const words = getLoadedOptions(question);
      const answer = toEditableAnswer(getLoadedAnswer(question, []));
      return { ...base, options: words.length > 1 ? words : undefined, correctAnswer: answer };
    }

    if (body === "groups") {
      const sorting = getEditableSorting(question, language);
      return { ...base, ...(sorting.leftItems.length > 0 ? sorting : getTypeFields(questionType)) };
    }
    if (body === "order") {
      // Edited in the right order, which is also the answer. The paper mixes them.
      const items = parseTextList(question.correct_answer ?? question.correctAnswer) ?? getLoadedOptions(question);
      return { ...base, options: items.length > 1 ? items : getTypeFields(questionType).options, correctAnswer: "" };
    }
    if (body === "number") return { ...base, options: getLoadedOptions(question).slice(0, 1), correctAnswer: getLoadedAnswer(question, []) };

    const hasOptions = ["choices", "checkboxes", "true_false"].includes(body);
    const loadedOptions = hasOptions ? getLoadedOptions(question) : [];
    const options = loadedOptions.length > 1 ? loadedOptions : getTypeFields(questionType).options;
    return { ...base, options, correctAnswer: getLoadedAnswer(question, options ?? []) };
  });
}

/** Empty questions to fill in by hand, as many of each type as the assessment asks for. */
export function buildBlankQuestions(assessment) {
  const questions = (assessment?.question_blocks || []).flatMap((block) =>
    Array.from({ length: Number(block.question_count || block.questionCount) || 1 }, () =>
      ({
        ...createBlankQuestion(getQuestionType(block) || DEFAULT_QUESTION_TYPE, getLoadedMarks(block, getQuestionType(block), assessment)),
        wordLimit: getWordLimit(getQuestionType(block), block),
        blockId: block.id,
        ...(isAboutPassage(block) && { passage: block.passage }),
      })
    )
  );
  return questions.length > 0 ? questions : [createBlankQuestion()];
}

const getFilledOptions = (question) =>
  (question.options || []).map((option) => option.trim()).filter(Boolean);

/** The translation key of what a question still needs, or null when it can be printed. */
export function getQuestionProblem(question, language) {
  if (!question.questionText.trim()) return "needText";
  const body = getPaperBody(question.questionType);
  const isShort = getFilledOptions(question).length < 2;
  if ((body === "choices" || body === "checkboxes") && isShort) return "needOptions";
  if (body === "order" && isShort) return "needItems";
  if (body === "groups") {
    const { leftItems, rightItems } = getCompleteSorting(question);
    return leftItems.length < 2 || rightItems.length < 2 ? "needGroups" : null;
  }
  if (body === "columns" && getCompleteRows(question, language).leftItems.length < 2) return "needPairs";
  return null;
}

/** Questions as they are saved: unfinished ones too, without the ids used on screen. */
export const toSavedQuestions = (questions) =>
  questions.map((question) => ({ ...question, id: undefined, marks: Number(question.marks) || 1 }));

/** Questions as the print endpoint takes them. */
export function toPrintedQuestions(questions, language = "en") {
  return questions.map((question, index) => {
    const base = {
      questionNumber: index + 1,
      questionText: question.questionText.trim(),
      questionType: question.questionType,
      marks: Number(question.marks) || 1,
      ...getPrintedWordLimit(question),
      ...(isAboutPassage(question) && { passage: question.passage }),
    };
    const body = getPaperBody(question.questionType);
    if (body === "columns") {
      const rows = getCompleteRows(question, language);
      return { ...base, ...rows, correctAnswer: buildMatchingAnswerMap(rows.leftItems, rows.rightItems) };
    }
    if (body === "groups") return { ...base, ...getCompleteSorting(question) };
    const options = getFilledOptions(question);
    const toAnswer = { gap: () => toStoredAnswer(question), order: () => JSON.stringify(options) }[body];
    const correctAnswer = toAnswer ? toAnswer() : question.correctAnswer?.trim();
    return {
      ...base,
      ...(options.length > 0 && { options }),
      ...(correctAnswer && { correctAnswer }),
    };
  });
}
