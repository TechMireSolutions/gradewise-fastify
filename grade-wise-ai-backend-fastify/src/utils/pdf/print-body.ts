/** What one version of a paper prints for the types whose answer has several parts, or is a number. */
import { readSortingKey } from "../../modules/assessments/question-types/categorizing.js";
import type { PaperBody } from "../../modules/assessments/question-types/types.js";
import { readTextList } from "../../modules/assessments/text-compare.js";
import { reorderOptions, stripOwnLetters } from "../option-order.js";
import { shuffled, shuffledApart } from "../shuffle.js";
import { optionLetter } from "./matching-columns.js";
import type { LangLabels, PaperQuestion } from "./types.js";
import type { PrintedQuestion } from "./versions.js";

const normalize = (value: string) => value.trim().toLowerCase();

/** Which choice is correct, given as its text, its letter or, for true/false, in English. */
export function findCorrectOption(answer: string, options: string[], original: string[], body: PaperBody | undefined): number {
  const wanted = normalize(answer);
  for (const list of [options, original]) {
    const index = list.findIndex((option) => normalize(option) === wanted);
    if (index !== -1) return index;
  }
  if (body === "true_false") return wanted === "true" ? 0 : wanted === "false" ? 1 : -1;
  const letter = /^\(?([a-h])[.):]?$/.exec(wanted)?.[1];
  const index = letter ? letter.charCodeAt(0) - 97 : -1;
  return index < options.length ? index : -1;
}

/** "B. Rome" */
export const labelChoice = (lbl: LangLabels, options: readonly string[], index: number): string =>
  `${optionLetter(lbl, index)}. ${options[index] ?? ""}`;

const toTexts = (list: readonly string[] | undefined): string[] => (list ?? []).map((text) => text.trim()).filter(Boolean);

interface PrintContext {
  version: number;
  lbl: LangLabels;
  /** The same numbers for the paper, its preview and its key. */
  random: () => number;
}
type PrintedBody = Pick<PrintedQuestion, "options"> & Partial<PrintedQuestion>;

function printCheckboxes(q: PaperQuestion, { version, lbl, random }: PrintContext): PrintedBody {
  const given = toTexts(q.options);
  const original = stripOwnLetters(given);
  const options = version > 0 ? reorderOptions(original, random) : original;
  const answer = q.correctAnswer?.trim() ?? "";
  const key = readTextList(answer) ?? answer.split("|");
  const correct = key.map((text) => findCorrectOption(text, original, given, "checkboxes"));
  if (!answer || correct.includes(-1)) return { options, answer: answer && key.join(" | ") };
  const correctIndexes = correct.map((index) => options.indexOf(original[index]!)).sort((a, b) => a - b);
  return { options, correctIndexes, answer: correctIndexes.map((index) => labelChoice(lbl, options, index)).join(" | ") };
}

function printOrder(q: PaperQuestion, { lbl, random }: PrintContext): PrintedBody {
  const key = toTexts(readTextList(q.correctAnswer) ?? undefined);
  // Without a key there is no right order to hide.
  if (key.length < 2) return { options: toTexts(q.options) };
  const options = shuffledApart(key, random);
  return { options, answer: key.map((item) => labelChoice(lbl, options, options.indexOf(item))).join(" | ") };
}

function printGroups(q: PaperQuestion, { random }: PrintContext): PrintedBody {
  const items = toTexts(q.leftItems);
  const groups = toTexts(q.rightItems);
  const key = new Map(Object.entries(readSortingKey(q.correctAnswer)));
  const answer = groups.map((group) => `${group}: ${items.filter((item) => key.get(item) === group).join(", ") || "—"}`).join(" | ");
  return { options: [], sorting: { items: shuffled(items, random), groups }, answer: key.size > 0 ? answer : undefined };
}

function printNumber(q: PaperQuestion): PrintedBody {
  const unit = q.options?.[0]?.trim() || undefined;
  const answer = q.correctAnswer?.trim();
  return { options: [], unit, answer: answer && [answer, unit].filter(Boolean).join(" ") };
}

export const PRINT_BODY: Partial<Record<PaperBody, (q: PaperQuestion, context: PrintContext) => PrintedBody>> = {
  checkboxes: printCheckboxes,
  order: printOrder,
  groups: printGroups,
  number: printNumber,
};
