/** Reads the questions in an AI reply, including one that was cut off in the middle. */
import { isRecord, parseAiJson, stripCodeFences } from "../../ai/parse-json.js";
import { rawChunkId, rawQuestionText, type RawQuestion } from "./raw-question.js";

const LIST_KEYS = ["questions", "items", "results"] as const;

const isQuestion = (value: unknown): value is RawQuestion =>
  isRecord(value) && (rawQuestionText(value) !== undefined || rawChunkId(value) !== undefined);

function readParsed(parsed: unknown): RawQuestion[] {
  if (Array.isArray(parsed)) return parsed.filter(isRecord);
  if (!isRecord(parsed)) return [];
  for (const key of LIST_KEYS) {
    const list = parsed[key];
    if (Array.isArray(list)) return list.filter(isRecord);
  }
  return isQuestion(parsed) ? [parsed] : [];
}

/**
 * The complete questions of a reply that is not valid JSON as a whole: the
 * reply reached its length limit, or one question in it is malformed. Only
 * objects directly in the list count, never the translations inside one.
 */
function salvageQuestions(text: string): RawQuestion[] {
  const found: RawQuestion[] = [];
  const open: Array<{ bracket: string; at: number }> = [];
  let inString = false;

  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (inString) {
      if (char === "\\") at++;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = open.length > 0;
    else if (char === "{" || char === "[") open.push({ bracket: char, at });
    else if (char === "}" || char === "]") {
      const start = open.pop();
      const isInList = open.at(-1)?.bracket === "[" && open.length <= 2;
      if (char !== "}" || start?.bracket !== "{" || !isInList) continue;
      try {
        const value: unknown = JSON.parse(text.slice(start.at, at + 1));
        if (isQuestion(value)) found.push(value);
      } catch {
        // This one question is malformed. It is asked for again.
      }
    }
  }
  return found;
}

export function readAiQuestions(raw: string): RawQuestion[] {
  if (typeof raw !== "string" || !raw) return [];
  const questions = readParsed(parseAiJson(raw));
  return questions.length > 0 ? questions : salvageQuestions(stripCodeFences(raw));
}
