/**
 * What is heard in one section of a recording, line by line with the time. Models sometimes skip minutes
 * of a recording without saying so. The times show where, so that the gap can be heard again.
 */
import { toLatinDigits } from "../../../utils/digits.js";

export interface Line {
  /** Seconds from the start of the recording. */
  at: number;
  text: string;
}

export interface Stretch {
  from: number;
  to: number;
}

/** Nobody in a lesson is silent for so long without a reason. */
const GAP_SECONDS = 75;
/** Times are not exact. */
const SLACK_SECONDS = 30;
/** "[04:15]", also with parts of a second or an end after it, or without brackets. */
const MARK = /^\s*(?:\[\s*(\d{1,3}(?::\d{1,2}){1,2})[\d\s:.,–-]*\]|(\d{1,3}(?::\d{2}){1,2})(?=\s))[\s:–-]*/;
const ENDS_SENTENCE = /[.!?۔؟…]["'”’)\]]*$/;

const toSeconds = (clock: string): number => clock.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

/** How far the times are off: some count from the start of the section, and some are wrong altogether. */
function findShift(times: readonly number[], { from, to }: Stretch): number {
  const inside = times.filter((time) => time >= from - SLACK_SECONDS && time <= to + SLACK_SECONDS).length;
  if (inside * 2 >= times.length) return 0;
  return Math.max(...times) <= to - from + SLACK_SECONDS ? from : from - (times[0] ?? 0);
}

/** The lines of a reply. One without a time belongs to the line before it. */
export function readLines(reply: string, section: Stretch): Line[] {
  const found: Array<{ time: number | null; text: string }> = reply.split("\n").flatMap((line) => {
    const mark = MARK.exec(toLatinDigits(line));
    const text = line.slice(mark?.[0].length ?? 0).trim();
    const clock = mark?.[1] ?? mark?.[2];
    return text ? [{ time: clock ? toSeconds(clock) : null, text }] : [];
  });
  const shift = findShift(found.flatMap(({ time }) => time ?? []), section);
  let last = section.from;
  return found.map(({ time, text }) => {
    const at = time === null ? last : time + shift;
    // A single wrong time must not move the lines after it.
    if (at >= last && at <= section.to + SLACK_SECONDS) last = Math.min(at, section.to);
    return { at: last, text };
  });
}

/** The longest stretches without a line, in the order of the recording. */
export function findGaps(lines: readonly Line[], { from, to }: Stretch, most: number): Stretch[] {
  const times = [from, ...lines.map(({ at }) => at), to];
  return times
    .slice(1)
    .map((time, i) => ({ from: times[i] ?? from, to: time }))
    .filter((gap) => gap.to - gap.from > GAP_SECONDS)
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, most)
    .sort((a, b) => a.from - b.from);
}

/** Puts what is shown after the sentence that is said meanwhile. What is shown together becomes one line. */
export function addShown(said: readonly Line[], shown: readonly Line[]): string[] {
  const waiting = [...shown];
  const showUntil = (at: number): string[] => {
    const texts = new Map<number, string[]>();
    while (waiting[0] && waiting[0].at < at) {
      const { at: time, text } = waiting.shift() as Line;
      texts.set(time, [...(texts.get(time) ?? []), text]);
    }
    return [...texts.values()].map((together) => `On screen: ${together.join(" / ")}`);
  };
  let isOpen = false;
  const lines = said.flatMap(({ at, text }) => {
    // Some speech is written down without any full stop.
    const canWait = isOpen && at - (waiting[0]?.at ?? at) < SLACK_SECONDS;
    const before = canWait ? [] : showUntil(at);
    isOpen = !ENDS_SENTENCE.test(text);
    return [...before, text];
  });
  return [...lines, ...showUntil(Infinity)];
}

const toWords = (text: string): string[] => text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
/** Three words in a row are rarely said twice by chance. */
const toPhrases = (words: readonly string[]): string[] => words.slice(2).map((word, i) => `${words[i]} ${words[i + 1]} ${word}`);

/**
 * The lines that were missing. A gap can also come from wrong times, and then all of it was heard before.
 * A line that is too short to judge goes with the line before it.
 */
export function findNewLines(known: readonly Line[], again: readonly Line[]): Line[] {
  const phrases = new Set(toPhrases(known.flatMap(({ text }) => toWords(text))));
  const shareKnown = (own: readonly string[]) => own.filter((phrase) => phrases.has(phrase)).length / own.length;
  const all = toPhrases(again.flatMap(({ text }) => toWords(text)));
  if (all.length > 0 && shareKnown(all) > 0.5) return [];
  let isNew = true;
  return again.filter(({ text }) => {
    const own = toPhrases(toWords(text));
    if (own.length > 0) isNew = shareKnown(own) <= 0.5;
    return isNew;
  });
}

/** All lines in the order of the recording. Lines of the same second keep the order in which they are given. */
export const mergeLines = (...lists: ReadonlyArray<readonly Line[]>): Line[] => lists.flat().sort((a, b) => a.at - b.at);
