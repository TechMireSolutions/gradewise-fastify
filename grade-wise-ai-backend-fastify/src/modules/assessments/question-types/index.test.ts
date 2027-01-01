import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NUMBER_GROUPS } from "../../config/site-settings.js";
import { QuestionBlockSchema } from "../assessments.schema.js";
import { QUESTION_TYPE_NAMES, findQuestionType } from "./index.js";

interface Case {
  type: string;
  settingsName: string;
  seconds: number;
  marks: number;
  /** 600 when it is missing. */
  maxSeconds?: number;
  marking: string | null;
  isTyped: boolean;
  paper: string;
  settings: string[];
  size: { fields: string[]; min: number; max: number } | null;
}

/** The frontend tests its own definitions with the same file. */
const cases = JSON.parse(readFileSync(new URL("./question-types.cases.json", import.meta.url), "utf8")) as Case[];
const exams: Record<string, { default: number; max: number }> = NUMBER_GROUPS.exams;

describe("the question types agree with the frontend", () => {
  it("has the same types", () => {
    expect([...QUESTION_TYPE_NAMES].sort()).toEqual(cases.map(({ type }) => type).sort());
  });

  it.each(cases)("$type", ({ type, settingsName, seconds, marks, maxSeconds = 600, marking, isTyped, paper, settings, size }) => {
    const definition = findQuestionType(type);
    expect(definition).toMatchObject({ settingsName, defaults: { seconds, marks }, paper });
    expect(definition?.marking ?? null).toBe(marking);
    expect(Boolean(definition?.isWritten)).toBe(isTyped);
    const values = { style: "scenario", extraItems: 2, blanks: 3, wordBank: true, items: 5, groups: 3, groupItems: 8, wordLimit: 500 };
    const taken = Object.entries(values).filter(
      ([key, value]) => QuestionBlockSchema.safeParse({ questionType: type, settings: { [key]: value } }).success
    );
    expect(taken.map(([key]) => key).sort()).toEqual([...settings].sort());
    const takesTime = (durationPerQuestion: number) => QuestionBlockSchema.safeParse({ questionType: type, durationPerQuestion }).success;
    expect([maxSeconds, maxSeconds + 1].map(takesTime)).toEqual([true, false]);
    expect(exams[`${settingsName}Seconds`]?.max).toBe(maxSeconds);
    expect([exams[`${settingsName}Seconds`]?.default, exams[`${settingsName}Marks`]?.default]).toEqual([seconds, marks]);

    const isAccepted = (count: number) =>
      QuestionBlockSchema.safeParse({
        questionType: type,
        ...Object.fromEntries((size?.fields ?? []).map((field) => [field, count])),
      }).success;
    if (size) expect([size.min - 1, size.min, size.max, size.max + 1].map(isAccepted)).toEqual([false, true, true, false]);
  });
});
