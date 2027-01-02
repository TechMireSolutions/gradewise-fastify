import "../../lib/load-env.js";
import { LANGUAGE_CODES, LANGUAGE_NAMES } from "../../constants/languages.js";
import { errorMessage } from "../../utils/errors.js";
import type { Passage } from "../../db/schema.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { isAsAsked } from "./question-checks.js";
import { writePassagesAndQuestions } from "./exam-writer.js";
import { findContentFocus } from "./instruction-focus.js";
import { rawCorrectAnswer, rawQuestionText } from "./raw-question.js";

/**
 * Writes one small exam in each language with the real AI, to judge a change
 * to the prompts, and checks that instructions are understood. It saves no exam.
 *
 *   npm run prompts:check             every language
 *   npm run prompts:check -- ur en    only these, such as with a free key that allows few calls a minute
 *
 * Needs a TEXT_..._KEYS value in .env or a key saved in the app. Makes 15 to 31
 * paid AI calls.
 */
const PAGES = [
  "Photosynthesis takes place in the chloroplasts. The light reactions in the thylakoid membranes split water, release oxygen and store energy in ATP and NADPH.",
  "The Calvin cycle runs in the stroma. It uses ATP and NADPH from the light reactions to fix carbon dioxide into sugar. The enzyme RuBisCO adds carbon dioxide to RuBP.",
  "Mitochondria release energy from glucose in aerobic respiration. Glycolysis happens in the cytoplasm, the Krebs cycle in the matrix, and the electron transport chain on the inner membrane.",
  "Osmosis is the movement of water through a partially permeable membrane from a dilute to a more concentrated solution. A plant cell in pure water becomes turgid but does not burst, because of its cell wall.",
  "Enzymes are proteins that speed up reactions. Each has an active site that fits its substrate. High temperature changes the shape of the active site, and the enzyme is denatured.",
  "Diffusion is the net movement of particles from a higher to a lower concentration. It needs no energy from the cell, unlike active transport, which uses ATP to move particles the other way.",
  "Ribosomes make proteins. The nucleus holds DNA, and messenger RNA carries a copy of a gene from the nucleus to a ribosome.",
].map((text, i) => ({ pageNumber: i + 1, text }));

const BLOCKS: QuestionBlockLike[] = [
  { questionType: "multiple_choice", questionCount: 3, numOptions: 5, difficulty: "hard" },
  { questionType: "true_false", questionCount: 1 },
  { questionType: "matching", questionCount: 1, leftCount: 3 },
  {
    questionType: "short_answer",
    questionCount: 1,
    positiveMarks: 3,
    marking: { criteria: [{ key: "facts", weight: 50 }, { key: "explanation", weight: 30 }, { key: "terms", weight: 20 }] },
  },
  { questionType: "fill_in_the_blank", questionCount: 1 },
  { questionType: "multiple_choice", questionCount: 2, settings: { style: "assertion_reason" }, thinkingLevel: "analysis" },
  { questionType: "multiple_choice", questionCount: 1, settings: { style: "statements" }, thinkingLevel: "understanding" },
  { questionType: "multiple_choice", questionCount: 1, settings: { style: "scenario" }, thinkingLevel: "application" },
  { questionType: "fill_in_the_blank", questionCount: 1, settings: { blanks: 3 } },
  { questionType: "fill_in_the_blank", questionCount: 1, settings: { blanks: 2, wordBank: true } },
  { questionType: "matching", questionCount: 1, leftCount: 3, settings: { extraItems: 2 } },
  { questionType: "multiple_select", questionCount: 1, numOptions: 5 },
  { questionType: "ordering", questionCount: 1, settings: { items: 4 } },
  { questionType: "categorizing", questionCount: 1, settings: { groups: 2, groupItems: 6 } },
  { questionType: "numerical", questionCount: 1, instructions: "A calculation about magnification, diffusion distance or respiration." },
  {
    questionType: "long_answer",
    questionCount: 1,
    positiveMarks: 10,
    settings: { wordLimit: 400 },
    thinkingLevel: "analysis",
    marking: { criteria: [{ key: "facts", weight: 50 }, { key: "explanation", weight: 30 }, { key: "terms", weight: 20 }] },
  },
  { questionType: "short_answer", questionCount: 1, passage: 0 },
  { questionType: "multiple_choice", questionCount: 2, passage: 0, thinkingLevel: "understanding" },
];
const PASSAGES: Passage[] = [
  {
    assessmentId: 0, position: 0, source: "ai", title: null, text: null, pageFrom: null, pageTo: null, length: 200,
    instructions: "A diary entry of a student who watches a plant cell under a microscope for the first time.",
  },
];
const SLOTS = BLOCKS.flatMap((block) => Array.from({ length: block.questionCount }, () => block));

let hasFailed = false;

/** What the AI should find in instructions for 4 questions about PAGES: pages about it, how many questions come from these pages and not from all, and how many connect two parts. */
const INSTRUCTIONS: Array<{ text: string; pages?: number[]; about: number; connected?: number }> = [
  { text: "Focus on conceptual understanding rather than rote memorization. Ground questions in practical real-world examples.", about: 0 },
  { text: "صرف انزائمز (خامروں) کے بارے میں سوال بنائیں۔", pages: [5], about: 4 },
  { text: "Exactly one question about osmosis.", pages: [4], about: 1 },
  { text: "Do not compare topics with each other. Connect questions to everyday life.", about: 0 },
  { text: "قارن بين البناء الضوئي والتنفس الخلوي في سؤالين.", pages: [1], about: 2, connected: 2 },
  { text: "دو سوالوں میں اوسموسس اور ڈفیوژن کا موازنہ کریں۔", pages: [4], about: 2, connected: 2 },
  { text: "No questions about ribosomes or DNA.", about: 0 },
];
console.log("===== Understanding of instructions =====");
for (const { text, pages = [], about, connected = 0 } of INSTRUCTIONS) {
  const { wishes, questions, warning } = await findContentFocus(PAGES, [{ questionCount: 4 }], text);
  const wanted = new Set(wishes.flatMap((wish) => [...(wish?.pages ?? [])].map(({ pageNumber }) => pageNumber)));
  const isRight =
    !warning &&
    pages.every((page) => wanted.has(page)) &&
    wishes.filter((wish) => wish?.pages && wish.pages.size < PAGES.length).length === about &&
    questions.filter(({ isConnected }) => isConnected).length === connected;
  if (!isRight) hasFailed = true;
  const left = new Set(wishes.flatMap((wish) => [...(wish?.except ?? [])].map(({ pageNumber }) => pageNumber)));
  console.log(`\n${isRight ? "ok" : "NOT UNDERSTOOD"}: ${text}\n  ${warning ?? `pages asked for: ${[...wanted].join(", ") || "any"}; left out: ${[...left].join(", ") || "none"}; connected: ${questions.filter(({ isConnected }) => isConnected).length}`}`);
}

const chosen = process.argv.slice(2);
for (const language of LANGUAGE_CODES.filter((code) => chosen.length === 0 || chosen.includes(code))) {
  const { questions, passages, error } = await writePassagesAndQuestions({
    assessment: { title: "Cell biology", prompt: "For 16-year-old students. Ask about processes, not definitions." },
    blocks: BLOCKS,
    passages: PASSAGES,
    context: { assignments: PAGES, passageTexts: [PAGES.map(({ text }) => text)] },
    language,
  });
  console.log(`\n===== ${LANGUAGE_NAMES[language]} =====`);
  passages.forEach((passage) => console.log(`\nPassage: ${passage ? `${passage.title}\n${passage.text}` : "NOT WRITTEN"}`));
  if (passages.includes(null)) hasFailed = true;
  questions.forEach((question, i) => {
    const block = SLOTS[i] as QuestionBlockLike;
    const verdict = !question ? "NOT WRITTEN" : isAsAsked(question, block, language) ? "ok" : "NOT AS ASKED";
    console.log(`\nQ${i + 1} ${block.questionType}: ${verdict}`);
    if (question) {
      const { options, left_items: left, right_items: right, extra_items: extra, rubric_points: points } = question;
      console.log(String(rawQuestionText(question)));
      for (const list of [options, left, right, extra, points]) if (Array.isArray(list)) console.log(`  ${list.join("  |  ")}`);
      const answer = rawCorrectAnswer(question) ?? "the rows above";
      console.log(`  Answer: ${typeof answer === "string" ? answer : JSON.stringify(answer)}`);
    }
    if (verdict !== "ok") hasFailed = true;
  });
  if (error) console.log(`\nFirst AI error: ${errorMessage(error)}`);
}
console.log(hasFailed ? "\nSome instructions were not understood, or some questions were not written or not as asked." : "\nEvery question was written as asked. Read them to judge the quality.");
process.exit(hasFailed ? 1 : 0);
