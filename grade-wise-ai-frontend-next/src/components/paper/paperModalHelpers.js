import { DEFAULT_QUESTION_TYPE, findQuestionType } from "../../config/questionTypes/index.js";
import { splitBlankRuns } from "../../utils/blankSegments.js";
import { alignMatchingRows, buildMatchingAnswerMap } from "../../utils/matchingColumns.js";
import { getQuestionType } from "../../utils/questionTypes.js";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M"];
/** The most choices of one question. A word bank can hold the words of 10 blanks and some more. */
export const getMaxOptions = (type) => (getPaperBody(type) === "gap" ? 13 : 8);
export const MAX_EXTRA_ITEMS = 3;
/** As many as the server prints on one paper. */
export const MAX_QUESTIONS = 200;

/** What is printed under a question of `type`: see `paper` in the question types. */
export const getPaperBody = (type) => findQuestionType(type)?.paper;

/** Fields that `type` needs and a question of another type may lack. */
export function getTypeFields(type, question = {}, language = "en") {
  const body = getPaperBody(type);
  if (body === "columns") {
    const rows = getEditableRows(question, language);
    return { options: undefined, ...rows, correctAnswer: buildMatchingAnswerMap(rows.leftItems, rows.rightItems) };
  }
  const options = {
    choices: question.options?.length > 2 ? question.options : ["", "", "", ""],
    true_false: ["True", "False"],
  }[body];
  return { options, leftItems: undefined, rightItems: undefined, extraItems: undefined, correctAnswer: "" };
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

/** The answer after one of the choices it names was changed from `before` to `after`. */
export const renameInAnswer = ({ questionType, correctAnswer = "" }, before, after) => {
  if (!before) return correctAnswer;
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
      ...((question.block_id ?? question.blockId) && { blockId: question.block_id ?? question.blockId }),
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

    const hasOptions = body === "choices" || body === "true_false";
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
        blockId: block.id,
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
  if (body === "choices" && getFilledOptions(question).length < 2) return "needOptions";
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
    };
    const body = getPaperBody(question.questionType);
    if (body === "columns") {
      const rows = getCompleteRows(question, language);
      return { ...base, ...rows, correctAnswer: buildMatchingAnswerMap(rows.leftItems, rows.rightItems) };
    }
    const options = getFilledOptions(question);
    const correctAnswer = body === "gap" ? toStoredAnswer(question) : question.correctAnswer?.trim();
    return {
      ...base,
      ...(options.length > 0 && { options }),
      ...(correctAnswer && { correctAnswer }),
    };
  });
}
