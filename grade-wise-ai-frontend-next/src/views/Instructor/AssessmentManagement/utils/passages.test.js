import test from "node:test";
import assert from "node:assert/strict";
import { assessmentSchema } from "../../../../schemas/assessmentSchemas.js";
import { createEmptyValues, fromAssessment, fromDraftContent, toDraftContent, toSubmission } from "./assessmentFormData.js";
import { validateAssessmentBuilder } from "./assessmentValidation.js";
import { arrangeBlocks, getPassageErrors, groupBlocks, makeContent, makePassageEntry, toContentPayload } from "./passages.js";
import { createBlockForType } from "./questionBlockTypes.js";

const block = (type, passage) => ({ ...createBlockForType(type), id: undefined, passage });
const pasted = { source: "pasted", title: "The River", text: "  The river rises in the mountains.  " };

test("a block keeps its passage, also after the passages change places", () => {
  const { passages, questionBlocks } = makeContent([block("matching"), block("true_false", 0), block("short_answer", 1)], [pasted, { source: "ai" }]);
  const swapped = [passages[1], passages[0]];
  const payload = toContentPayload({ questionBlocks: arrangeBlocks(questionBlocks, swapped), passages: swapped });
  assert.deepEqual(payload.questionBlocks.map(({ questionType, passage }) => [questionType, passage]), [
    ["matching", undefined],
    ["short_answer", 0],
    ["true_false", 1],
  ]);
  assert.deepEqual(payload.passages.map(({ source }) => source), ["ai", "pasted"]);
});

test("each passage gets its blocks, with their place in the whole form", () => {
  const { passages, questionBlocks } = makeContent([block("matching"), block("true_false", 0), block("short_answer", 1)], [pasted, pasted]);
  const { plain, groups } = groupBlocks(questionBlocks, passages);
  assert.deepEqual(plain.map(({ index }) => index), [0]);
  assert.deepEqual(groups.map(({ blocks }) => blocks.map(({ index }) => index)), [[1], [2]]);
});

test("only what belongs to the source is sent", () => {
  const passage = { ...makePassageEntry(pasted), instructions: "About rivers", length: "", pageFrom: "3" };
  const send = (source) => toContentPayload({ questionBlocks: [], passages: [{ ...passage, source }] }).passages[0];
  assert.deepEqual(send("pasted"), { source: "pasted", title: "The River", text: "The river rises in the mountains." });
  assert.deepEqual(send("excerpt"), { source: "excerpt", title: "The River", length: 250, pageFrom: 3, pageTo: null });
  assert.deepEqual(send("ai"), { source: "ai", title: "The River", instructions: "About rivers", length: 250, pageFrom: 3, pageTo: null });
});

test("a passage is checked for what its source needs", () => {
  const errorsOf = (raw, form) => Object.keys(getPassageErrors(makePassageEntry(raw), form));
  const link = { externalLinks: ["https://example.com/a"] };
  assert.deepEqual(errorsOf({ source: "pasted" }), ["passageText"]);
  assert.deepEqual(errorsOf({ source: "pasted", text: "x".repeat(20_001) }), ["passageText"]);
  assert.deepEqual(errorsOf({ source: "excerpt" }), ["passageSource"]);
  assert.deepEqual(errorsOf({ source: "excerpt", pageFrom: 5, pageTo: 2 }, link), ["passagePageTo"]);
  assert.deepEqual(errorsOf({ source: "ai" }), ["passageInstructions"]);
  assert.deepEqual(errorsOf({ source: "ai", length: 20 }, { prompt: "Rivers" }), ["passageLength"]);
  assert.deepEqual(errorsOf({ source: "ai" }, link), []);
});

test("an assessment with only a pasted passage needs no instructions, and errors follow the page", () => {
  const form = { title: "Reading", prompt: "", maxAttempts: 1, externalLinks: [""] };
  const content = makeContent([block("true_false", 0)], [pasted]);
  assert.equal(validateAssessmentBuilder(form, content.questionBlocks, content.passages).valid, true);

  const [first, second] = [makePassageEntry(pasted), makePassageEntry({ source: "pasted" })];
  const blocks = [{ ...createBlockForType(), passage: second.id, questionCount: 0 }];
  const { errors } = validateAssessmentBuilder(form, blocks, [first, second]);
  assert.deepEqual(Object.keys(errors), ["passage-0", "passageText-1", "questionCount-0"]);
});

test("passages survive a draft and a saved assessment", () => {
  const values = { ...createEmptyValues(), ...makeContent([block("matching"), block("true_false", 0)], [{ ...pasted, title: "دریا" }]) };
  const text = JSON.stringify(toDraftContent(values));
  assert.equal(JSON.stringify(toDraftContent(fromDraftContent(JSON.parse(text)))), text);

  const loaded = fromAssessment({
    title: "Reading",
    prompt: "Rivers",
    passages: [{ source: "ai", title: null, text: null, instructions: "A story", page_from: 2, page_to: 4, length: 300 }],
    question_blocks: [{ id: 7, question_type: "true_false", question_count: 2, duration_per_question: 60, positive_marks: "1.00", negative_marks: "0.00", passage: 0 }],
  });
  const submission = toSubmission(loaded);
  assert.deepEqual(submission.passages, [{ source: "ai", title: null, instructions: "A story", length: 300, pageFrom: 2, pageTo: 4 }]);
  assert.deepEqual([submission.questionBlocks[0].id, submission.questionBlocks[0].passage], [7, 0]);
  assert.equal(assessmentSchema.safeParse(submission).success, true);
});
