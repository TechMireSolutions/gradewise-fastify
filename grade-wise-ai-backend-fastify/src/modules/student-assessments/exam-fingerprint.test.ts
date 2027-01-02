import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import type { QuestionBlock } from "../../db/schema.js";
import { getExamFingerprint } from "./exam-fingerprint.js";

const exam = { title: "Cells", prompt: "Enzymes", externalLinks: null };
const block = { id: 1, questionType: "true_false", questionCount: 2, durationPerQuestion: 60, positiveMarks: "1.00", negativeMarks: "0.00" } as QuestionBlock;

it("changes with the content, but not with a date, a revision or a block's id", () => {
  const before = getExamFingerprint(exam, [block], []);
  const moved = { ...exam, closesAt: new Date(), revision: 9 };
  expect(getExamFingerprint(moved, [{ ...block, id: 2, createdAt: new Date() }], [])).toBe(before);
  // Exams prepared before blocks had marking rules stay valid.
  expect(getExamFingerprint(exam, [{ ...block, marking: null, thinkingLevel: null, settings: null }], [])).toBe(before);
  expect(getExamFingerprint(exam, [{ ...block, thinkingLevel: "analysis" }], [])).not.toBe(before);
  expect(getExamFingerprint(exam, [{ ...block, settings: { extraItems: 1 } }], [])).not.toBe(before);
  expect(getExamFingerprint(exam, [{ ...block, marking: { perPair: true } }], [])).not.toBe(before);
  expect(getExamFingerprint({ ...exam, prompt: "Osmosis" }, [block], [])).not.toBe(before);
  expect(getExamFingerprint(exam, [{ ...block, durationPerQuestion: 90 }], [])).not.toBe(before);
  expect(getExamFingerprint(exam, [{ ...block, instructions: "Hard" }], [])).not.toBe(before);
});

it("changes with a passage", () => {
  const passage = { assessmentId: 1, position: 0, source: "pasted", title: null, text: "A river.", instructions: null, pageFrom: null, pageTo: null, length: null } as const;
  const about = { ...block, passage: 0 };
  const before = getExamFingerprint(exam, [about], [passage]);
  expect(getExamFingerprint(exam, [about], [{ ...passage, assessmentId: 2 }])).toBe(before);
  expect(getExamFingerprint(exam, [about], [{ ...passage, text: "A lake." }])).not.toBe(before);
});

it("throws away exams that were prepared from badly read links, and no others", () => {
  const withoutVersion = (externalLinks: string[] | null) =>
    createHash("sha256")
      .update(JSON.stringify([exam.title, exam.prompt, externalLinks, []]))
      .digest("hex");
  expect(getExamFingerprint(exam, [], [])).toBe(withoutVersion(null));
  const links = ["https://a.example/book.pdf"];
  expect(getExamFingerprint({ ...exam, externalLinks: links }, [], [])).not.toBe(withoutVersion(links));
});

it("changes when a source is read or changed, but not for links without stored text", () => {
  const linked = { ...exam, externalLinks: ["https://a.example/book.pdf"] };
  const before = getExamFingerprint(linked, [], []);
  expect(getExamFingerprint(linked, [], [], [])).toBe(before);
  expect(getExamFingerprint(linked, [], [], ["a"])).not.toBe(before);
  expect(getExamFingerprint(linked, [], [], ["a"])).not.toBe(getExamFingerprint(linked, [], [], ["b"]));
});
