/**
 * Cuts a source into the parts that the AI check judges and the instructor sees, and puts the parts
 * that are used together again. The text of a part is never changed.
 */
import type { SourcePart, StoredSource } from "../../db/schema.js";
import type { UnreadReason } from "./page-pictures.js";
import type { SourceContent, SourceKind } from "./source-content.js";

/** About one question's worth of text. */
const PART_CHARS = 900;
/** A recording has neither menus nor pages, only greetings and sponsors, which are short. */
const RECORDING_PART_CHARS = 500;
/** Menus and lists have short lines. */
const SHORT_LINE = 45;
/** Page numbers and repeated headers are not worth showing. */
const MIN_DROPPED = 40;

const isShort = (line: string): boolean => line.length < SHORT_LINE && !/[.!?۔؟:]$/.test(line);

/**
 * Whole lines, so that joining the parts gives the same text. With `byShape`, a run of short lines
 * is a part of its own: a menu must not take the paragraph after it with it.
 */
export function splitLines(text: string, byShape: boolean, size = PART_CHARS): string[] {
  const parts: string[][] = [];
  let length = 0;
  let previous = "";
  for (const line of text.split("\n")) {
    const isNew =
      parts.length === 0 || length >= size || (byShape && !previous.startsWith("#") && (line.startsWith("#") || isShort(line) !== isShort(previous)));
    if (isNew) {
      parts.push([]);
      length = 0;
    }
    parts.at(-1)?.push(line);
    length += line.length;
    previous = line;
  }
  return parts.map((lines) => lines.join("\n")).filter((part) => part.trim());
}

const squash = (text: string): string => text.replace(/[\s\u00AD-]+/g, "");

/** The lines that the cleaning removed. Words that it joined at the end of a line are not missing. */
function removedLines(whole: string, clean: string, isPage: boolean): string[] {
  const kept = new Set(clean.split("\n").map(squash));
  // Only pages are short enough to be searched for every line.
  const cleanText = isPage ? squash(clean) : "";
  return whole.split("\n").filter((line) => {
    const key = squash(line);
    return key && !kept.has(key) && !cleanText.includes(key);
  });
}

function toDropped(whole: string, clean: string, isPage: boolean): string[] {
  const removed = removedLines(whole, clean, isPage).join("\n");
  return removed.length >= MIN_DROPPED ? splitLines(removed, false) : [];
}

/** The parts of a source, with those that the rules removed at the end of their page. */
export function toParts(content: SourceContent): SourcePart[] {
  const parts: SourcePart[] = [];
  const add = (page: number, kept: string[], dropped: string[]) => {
    for (const text of kept) parts.push({ id: parts.length, page, text });
    for (const text of dropped) parts.push({ id: parts.length, page, text, dropped: "rules" });
  };
  if (content.type === "text") {
    const { text, wholeText = "" } = content;
    const own = content.kind === "recording" ? splitLines(text, false, RECORDING_PART_CHARS) : splitLines(text, true);
    add(0, own, toDropped(wholeText, text, false));
  } else {
    content.cleanPages.forEach((clean, i) => add(i + 1, clean ? splitLines(clean, false) : [], toDropped(content.pages[i] ?? "", clean, true)));
  }
  return parts;
}

export type PartChoices = Readonly<Record<string, "keep" | "drop">>;

/** What the instructor chose, or else what the cleaning found. */
export const isUsed = (part: SourcePart, choices: PartChoices): boolean => {
  const choice = choices[part.id];
  return choice ? choice === "keep" : !part.dropped;
};

/** What the instructor decided, for the parts that are still the same after another reading. */
export function keepChoices(old: readonly SourcePart[], choices: PartChoices, parts: readonly SourcePart[]): Record<string, "keep" | "drop"> {
  const byText = new Map(old.flatMap(({ id, text }) => (choices[id] ? [[text, choices[id]] as const] : [])));
  return Object.fromEntries(
    parts.flatMap((part) => {
      const choice = byText.get(part.text);
      // No choice is needed for what the cleaning decides by itself now.
      return choice && (choice === "keep") === Boolean(part.dropped) ? [[part.id, choice] as const] : [];
    })
  );
}

const joinParts = (parts: readonly SourcePart[]): string => parts.map(({ text }) => text).join("\n");

/** The source as exams read it: without what the cleaning or the instructor left out. */
export function toSourceContent(
  { kind, name }: { kind: SourceKind; name: string },
  { parts, pages, unreadPages = [], unreadReason }: StoredSource,
  choices: PartChoices
): SourceContent {
  const used = parts.filter((part) => isUsed(part, choices));
  if (!pages) return { kind, name, type: "text", text: joinParts(used) };
  const byPage = Map.groupBy(used, ({ page }) => page);
  const cleanPages = pages.map((_page, i) => joinParts(byPage.get(i + 1) ?? []));
  return {
    kind,
    name,
    type: "pages",
    pages,
    cleanPages,
    skippedPages: cleanPages.filter((page, i) => !page && pages[i]).length,
    unreadPages,
    ...(unreadReason && { unreadReason: unreadReason as UnreadReason }),
  };
}
