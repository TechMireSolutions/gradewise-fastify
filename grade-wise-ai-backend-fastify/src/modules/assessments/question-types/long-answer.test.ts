import { describe, expect, it } from "vitest";
import { getLineCount } from "../../../utils/pdf/questions.js";
import { LABELS } from "../../../utils/pdf/types.js";
import { buildPaperVersion } from "../../../utils/pdf/versions.js";
import { QuestionBlockSchema } from "../assessments.schema.js";
import { buildQuestionPrompt } from "../prompts/question-prompt.js";
import { normalizeQuestionsForBlocks } from "../question-parsing.js";
import { wordLimitOf } from "./index.js";

const block = { questionType: "long_answer", questionCount: 1, positiveMarks: 10, settings: { wordLimit: 800 } };

describe("long answers", () => {
  it("have a limit that only they may set", () => {
    expect([block, { questionType: "long_answer" }, { questionType: "short_answer" }].map((own) => wordLimitOf(own))).toEqual([800, 300, null]);
    const isValid = (questionType: string, wordLimit: number) => QuestionBlockSchema.safeParse({ questionType, settings: { wordLimit } }).success;
    expect([isValid("long_answer", 50), isValid("long_answer", 3000)]).toEqual([true, true]);
    expect([isValid("long_answer", 49), isValid("long_answer", 3001), isValid("short_answer", 500)]).toEqual([false, false, false]);
  });

  it("tell the AI how long the answer may be", () => {
    const { prompt } = buildQuestionPrompt({ title: "Biology", language: "en", requests: [{ index: 0, place: 0, block }] });
    expect(prompt).toContain("answered in at most 800 words");
  });

  it("keep the limit in previews", () => {
    const [question] = normalizeQuestionsForBlocks([{ question_text: "Discuss.", correct_answer: "An outline." }], [block]);
    expect(question).toMatchObject({ question_type: "long_answer", word_limit: 800 });
  });

  it("get lines for their words on paper, unless students write elsewhere", () => {
    expect(getLineCount("marks", { marks: 10, wordLimit: 150 })).toBe(15);
    expect(getLineCount(3, { marks: 10, wordLimit: 3000 })).toBe(28);
    expect(getLineCount(0, { marks: 10, wordLimit: 150 })).toBe(0);
    expect(getLineCount(3, { marks: 10 })).toBe(3);
  });

  it.each(Object.entries(LABELS))("have a section and a hint in %s", (_language, lbl) => {
    const [section] = buildPaperVersion([{ questionNumber: 1, questionText: "Discuss.", questionType: "long_answer", marks: 10, wordLimit: 400 }], 0, lbl);
    expect(section?.title).toBe(lbl.sectionTitles["long_answer"]);
    expect(section?.questions[0]).toMatchObject({ body: "lines", wordLimit: 400 });
    expect(lbl.upToWords).toContain("{count}");
  });
});
