import test from "node:test";
import assert from "node:assert/strict";
import {
  applyTemplate,
  createEmptyValues,
  describeTemplateChanges,
  fromAssessment,
  fromDraftContent,
  isWorthKeeping,
  summarizeTemplate,
  toAssignedSubmission,
  toDraftContent,
  toSubmission,
} from "./assessmentFormData.js";
import { assessmentSchema } from "../../../../schemas/assessmentSchemas.js";
import { ASSESSMENT_PRESETS } from "./assessmentPresets.js";
import { computeAssessmentSummary } from "./assessmentSummary.js";
import { createBlockForType } from "./questionBlockTypes.js";

const first = { id: "a", prompt: "Prompt A", maxAttempts: 2, blocks: [createBlockForType("matching")] };
const second = { id: "b", prompt: "Prompt B", maxAttempts: 3, blocks: [createBlockForType("true_false"), createBlockForType()] };

test("switching templates replaces the instructions and attempts of the first one", () => {
  const after = applyTemplate(applyTemplate(createEmptyValues(), first), second);
  assert.deepEqual([after.formState.prompt, after.formState.maxAttempts], ["Prompt B", 3]);
  assert.equal(after.formState.audience, null);
  assert.deepEqual(after.questionBlocks.map((block) => block.questionType), ["true_false", "multiple_choice"]);
  assert.equal(after.appliedTemplate.id, "b");
});

test("a template's card shows the figures that the form has after applying it", () => {
  for (const preset of ASSESSMENT_PRESETS) {
    const applied = applyTemplate(createEmptyValues(), { ...preset, prompt: preset.starterPrompt });
    const { totalQuestions, totalMarks, totalDurationSeconds } = computeAssessmentSummary({}, applied.questionBlocks);
    const card = summarizeTemplate(preset.blocks);
    assert.ok(card.totalDurationSeconds > 0, preset.label);
    assert.deepEqual([card.totalQuestions, card.totalMarks, card.totalDurationSeconds], [totalQuestions, totalMarks, totalDurationSeconds], preset.label);
  }
});

test("a template never replaces what the instructor wrote", () => {
  const applied = applyTemplate(createEmptyValues(), first);
  const edited = { ...applied, formState: { title: "Mine", prompt: "My rules", maxAttempts: "5" } };
  const after = applyTemplate(edited, second);
  assert.deepEqual(after.formState, { title: "Mine", prompt: "My rules", maxAttempts: "5" });
  assert.equal(after.questionBlocks.length, 2);
});

test("a template of the instructor's own does not bring along the ids of its blocks", () => {
  const { questionBlocks } = applyTemplate(createEmptyValues(), { ...first, blocks: [{ ...first.blocks[0], id: 9 }] });
  assert.equal("id" in toSubmission({ ...createEmptyValues(), questionBlocks }).questionBlocks[0], false);
});

test("a draft comes back as it was, also after JSON", () => {
  const values = applyTemplate(createEmptyValues(), first);
  values.formState.title = "حیاتیات";
  values.formState.audience = "7";
  values.formState.opensAt = "2027-01-04T09:00";
  values.formState.endsAtClose = false;
  values.linkEntries = [{ id: "x", url: "https://example.com" }, { id: "y", url: "" }];
  const text = JSON.stringify(toDraftContent(values));
  const restored = fromDraftContent(JSON.parse(text));
  assert.equal(JSON.stringify(toDraftContent(restored)), text);
  assert.equal(restored.linkEntries[0].url, "https://example.com");
  assert.equal(restored.formState.audience, "7");
});

test("a damaged draft still gives a usable form", () => {
  for (const content of [null, {}, { links: "x", questionBlocks: [] }, { questionBlocks: [{ questionType: "essay" }] }]) {
    const values = fromDraftContent(content);
    assert.equal(values.questionBlocks[0].questionType, "multiple_choice");
    assert.equal(values.linkEntries.length, 1);
  }
});

test("an untouched form is not worth keeping", () => {
  assert.equal(isWorthKeeping(createEmptyValues()), false);
  assert.equal(isWorthKeeping({ ...createEmptyValues(), questionBlocks: [createBlockForType("matching")] }), true);
  const values = createEmptyValues();
  values.formState.title = "B";
  assert.equal(isWorthKeeping(values), true);
});

test("a saved assessment is sent back with its block ids and accepted by the schema", () => {
  const values = fromAssessment({
    title: "Physics", prompt: "Waves", max_attempts: 2, external_links: null,
    question_blocks: [{ id: 4, question_type: "short_answer", question_count: 2, duration_per_question: 60, positive_marks: "2.50", negative_marks: "0.00" }],
  });
  const submission = toSubmission(values);
  assert.equal(submission.questionBlocks[0].id, 4);
  assert.equal(submission.questionBlocks[0].positiveMarks, 2.5);
  assert.equal(assessmentSchema.safeParse(submission).success, true);
});

test("when long answers are shown is saved, kept in drafts, and sent by a teacher of an assigned subject too", () => {
  const release = (values) => values.formState.longAnswerRelease;
  assert.equal(release(createEmptyValues()), "at_once");
  const values = fromAssessment({ title: "T", long_answer_release: "after_review", question_blocks: [] });
  assert.equal(release(values), "after_review");
  assert.equal(release(fromDraftContent(toDraftContent(values))), "after_review");
  assert.equal(release(fromDraftContent({ formState: { longAnswerRelease: "x" } })), "at_once");
  assert.equal(toAssignedSubmission(toSubmission(values)).longAnswerRelease, "after_review");
});

test("a template tells what it changed out of sight, and what a wrong answer costs", () => {
  const describe = (values, template) => describeTemplateChanges(values.formState, applyTemplate(values, template).formState, template);
  const empty = createEmptyValues();
  assert.equal(describe(empty, first), " It also filled in the AI instructions and set the number of attempts to 2.");
  const own = { ...empty, formState: { ...empty.formState, prompt: "My rules" } };
  assert.equal(describe(own, { ...first, maxAttempts: empty.formState.maxAttempts }), " Your own instructions for the exam were kept.");
  assert.equal(describe(applyTemplate(empty, first), first), "");
  assert.equal(describe(applyTemplate(empty, first), { ...first, prompt: "" }), " It also cleared the AI instructions.");

  const penaltiesOf = (...blocks) => summarizeTemplate(blocks).penalties;
  const choice = { questionType: "multiple_choice", questionCount: 2, negativeMarks: -0.25 };
  assert.deepEqual(penaltiesOf(choice, choice, { questionType: "true_false", negativeMarks: 0 }), ["-0.25 per wrong MCQ"]);
  // The AI never takes marks off.
  assert.deepEqual(penaltiesOf({ questionType: "short_answer", negativeMarks: -1 }), []);
});
