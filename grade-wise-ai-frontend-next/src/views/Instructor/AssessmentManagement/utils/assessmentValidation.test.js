import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_LIMITS } from "../../../../config/assessmentRules.js";
import { PROMPT_DIRECTIVE_CHIPS, toggleSuggestion } from "./aiSuggestions.js";
import { makeBlockEntry } from "./assessmentFormValues.js";
import { ASSESSMENT_PRESETS } from "./assessmentPresets.js";
import { computeAssessmentSummary, describeBlockFocus, hasOnlyGeneralInstructions, hasUsableSource } from "./assessmentSummary.js";
import { formatDuration } from "../../../../utils/formatDate.js";
import { getFieldKey, getPageRangeWarning, validateAssessmentBuilder } from "./assessmentValidation.js";
import { createBlockForType } from "./questionBlockTypes.js";

const DRIVE_FILE = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view";
const DRIVE_FOLDER = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp";

test("formatDuration renders seconds, minutes, and hours cleanly", () => {
  assert.strictEqual(formatDuration(0), "0s");
  assert.strictEqual(formatDuration(45), "45s");
  assert.strictEqual(formatDuration(120), "2m");
  assert.strictEqual(formatDuration(150), "2m 30s");
  assert.strictEqual(formatDuration(3600), "1h");
  assert.strictEqual(formatDuration(4500), "1h 15m");
});

test("computeAssessmentSummary computes totals, mix percentages, and readiness", () => {
  const form = {
    title: "Algorithms Midterm",
    prompt: "Focus on graphs",
    maxAttempts: 2,
    externalLinks: [DRIVE_FILE],
  };
  const blocks = [
    { questionType: "multiple_choice", questionCount: 6, durationPerQuestion: 60, positiveMarks: 1, negativeMarks: -0.25 },
    { questionType: "short_answer", questionCount: 4, durationPerQuestion: 120, positiveMarks: 2.5, negativeMarks: 0 },
  ];

  const summary = computeAssessmentSummary(form, blocks);
  assert.strictEqual(summary.totalQuestions, 10);
  assert.strictEqual(summary.totalMarks, 16);
  assert.strictEqual(summary.totalDurationSeconds, 840);
  assert.strictEqual(summary.formattedDuration, "14m");
  assert.strictEqual(summary.hasNegativeMarking, true);
  assert.strictEqual(summary.readiness.ready, true);
  assert.strictEqual(summary.typeBreakdown.length, 2);
  assert.strictEqual(summary.typeBreakdown[0].percent, 60);
  assert.strictEqual(summary.typeBreakdown[1].percent, 40);
});

test("validateAssessmentBuilder enforces limits and returns firstErrorId", () => {
  const invalid = validateAssessmentBuilder(
    {
      title: "Hi",
      prompt: "",
      language: "en",
      maxAttempts: 0,
      externalLinks: ["bad-url"],
    },
    [
      {
        questionType: "multiple_choice",
        questionCount: ASSESSMENT_LIMITS.MAX_QUESTIONS + 1,
        durationPerQuestion: 10,
        numOptions: 1,
        positiveMarks: 2,
        negativeMarks: -5,
      },
    ]
  );

  assert.strictEqual(invalid.valid, false);
  assert.strictEqual(invalid.firstErrorId, "title");
  assert.ok(invalid.errors.maxAttempts);
  assert.ok(invalid.errors.prompt);
  assert.ok(invalid.errors["external-link-0"]);
  assert.ok(invalid.errors["questionCount-0"]);
  assert.ok(invalid.errors["duration-0"]);
  assert.ok(invalid.errors["options-0"]);
  assert.ok(invalid.errors["negativeMarks-0"]);
});

test("every preset in ASSESSMENT_PRESETS passes validation with title and prompt", () => {
  for (const preset of ASSESSMENT_PRESETS) {
    const result = validateAssessmentBuilder(
      {
        title: `${preset.label} Test`,
        prompt: preset.starterPrompt,
        language: "en",
        maxAttempts: preset.maxAttempts,
        externalLinks: [],
      },
      preset.blocks.map(makeBlockEntry)
    );
    assert.strictEqual(result.valid, true, `Preset ${preset.id} failed: ${JSON.stringify(result.errors)}`);
  }
});

test("errors come in the order of the page", () => {
  const form = { title: "", prompt: "", maxAttempts: 0, externalLinks: [DRIVE_FOLDER], opensAt: "T09:00" };
  const blocks = [makeBlockEntry({ ...createBlockForType(), questionCount: 0 })];
  const { errors, firstErrorId } = validateAssessmentBuilder(form, blocks);
  assert.deepEqual(Object.keys(errors), ["title", "external-link-0", "prompt", "questionCount-0", "maxAttempts", "opensAt"]);
  assert.equal(firstErrorId, "title");
});

test("a link that can never be read is an error, and not a source", () => {
  const blocks = ASSESSMENT_PRESETS[0].blocks.map(makeBlockEntry);
  const form = { title: "Physics", prompt: "", maxAttempts: 1, externalLinks: [DRIVE_FOLDER] };
  assert.equal(hasUsableSource(form, blocks), false);
  assert.deepEqual(Object.keys(validateAssessmentBuilder(form, blocks).errors), ["external-link-0", "prompt"]);
  const withFile = { ...form, externalLinks: ["", DRIVE_FILE] };
  assert.equal(validateAssessmentBuilder(withFile, blocks).valid, true);
});

test("the same link twice is an error on the second one", () => {
  const form = { title: "Physics", prompt: "", maxAttempts: 1, externalLinks: [DRIVE_FILE, "", ` ${DRIVE_FILE} `] };
  const { errors } = validateAssessmentBuilder(form, [createBlockForType()]);
  assert.deepEqual(errors, { "external-link-2": "This is the same as link 1." });
});

test("marks have at least 0.01 and at most two decimals", () => {
  const form = { title: "Physics", prompt: "Waves", maxAttempts: 1, externalLinks: [] };
  const errorsFor = (changes) => Object.keys(validateAssessmentBuilder(form, [{ ...createBlockForType(), ...changes }]).errors);
  for (const positiveMarks of ["0.01", 0.07, "1.15", 100]) assert.deepEqual(errorsFor({ positiveMarks }), [], positiveMarks);
  for (const positiveMarks of ["", "-", 0, "0.001", "1.005", 101]) assert.deepEqual(errorsFor({ positiveMarks }), ["positiveMarks-0"], positiveMarks);
  for (const negativeMarks of ["", "-", "-0.", "-.", -0.25]) assert.deepEqual(errorsFor({ negativeMarks }), [], negativeMarks);
  for (const negativeMarks of ["-0.333", -2, -500]) assert.deepEqual(errorsFor({ negativeMarks }), ["negativeMarks-0"], negativeMarks);
});

test("an error follows its block when blocks move", () => {
  const [first, second] = [createBlockForType(), createBlockForType()];
  const key = getFieldKey("questionCount-0", { questionBlocks: [first, second], linkEntries: [] });
  assert.equal(getFieldKey("questionCount-1", { questionBlocks: [second, first], linkEntries: [] }), key);
  assert.notEqual(getFieldKey("questionCount-0", { questionBlocks: [second, first], linkEntries: [] }), key);
  assert.equal(getFieldKey("external-link-0", { questionBlocks: [], linkEntries: [{ id: "a" }] }), "external-link@a");
  assert.equal(getFieldKey("title", { questionBlocks: [], linkEntries: [] }), "title");
});

test("a page range outside a checked PDF is pointed out", () => {
  const pdfs = [{ name: "Biology.pdf", pageCount: 212 }, { name: "Notes.pdf", pageCount: 1 }];
  assert.equal(getPageRangeWarning({ pageFrom: "", pageTo: "" }, pdfs), null);
  assert.equal(getPageRangeWarning({ pageFrom: 1, pageTo: "" }, pdfs), null);
  assert.equal(getPageRangeWarning({ pageFrom: 5, pageTo: 9 }, pdfs), "“Notes.pdf” has only 1 page.");
  assert.match(getPageRangeWarning({ pageTo: "300" }, pdfs), /212 pages\. .*1 page\./);
});

test("whole-exam instructions are optional once every block has its own", () => {
  const form = { title: "Physics", prompt: "", maxAttempts: 1, externalLinks: [] };
  const guided = { ...createBlockForType("true_false"), instructions: "Use cases" };
  const plain = createBlockForType("true_false");
  assert.equal(validateAssessmentBuilder(form, [guided, guided]).valid, true);
  assert.equal(computeAssessmentSummary(form, [guided]).readiness.ready, true);
  assert.ok(validateAssessmentBuilder(form, [guided, plain]).errors.prompt);
  assert.ok(validateAssessmentBuilder(form, [{ ...plain, instructions: "  " }]).errors.prompt);
});

test("a block's pages and instructions are checked", () => {
  const form = { title: "Physics", prompt: "Waves", maxAttempts: 1, externalLinks: [] };
  const errorsFor = (changes) => Object.keys(validateAssessmentBuilder(form, [{ ...createBlockForType(), ...changes }]).errors);
  assert.deepEqual(errorsFor({ pageFrom: "3", pageTo: "" }), []);
  assert.deepEqual(errorsFor({ pageFrom: "10", pageTo: "9" }), ["pageTo-0"]);
  assert.deepEqual(errorsFor({ pageFrom: "1.5" }), ["pageFrom-0"]);
  assert.deepEqual(errorsFor({ pageTo: 0 }), ["pageTo-0"]);
  assert.deepEqual(errorsFor({ instructions: "x".repeat(1001) }), ["instructions-0"]);
});

test("describeBlockFocus says how hard and which pages", () => {
  assert.deepEqual(describeBlockFocus({ difficulty: "hard", pageFrom: 4, pageTo: 9 }), ["Hard", "PDF pages 4–9"]);
  assert.deepEqual(describeBlockFocus({ pageFrom: "4" }), ["PDF page 4 onwards"]);
  assert.deepEqual(describeBlockFocus({ pageTo: 9 }), ["PDF pages 1–9"]);
  assert.deepEqual(describeBlockFocus({ difficulty: "", pageFrom: "7", pageTo: 7 }), ["PDF page 7"]);
  assert.deepEqual(describeBlockFocus({ difficulty: null, pageFrom: null }), []);
});

test("toggleSuggestion adds a phrase on its own line and takes it out again", () => {
  assert.equal(toggleSuggestion("", "Use cases."), "Use cases.");
  const added = toggleSuggestion("My rule", "Use cases.");
  assert.equal(added, "My rule\nUse cases.");
  assert.equal(toggleSuggestion(added, "Use cases."), "My rule");
});

test("marks are added up per thinking level once a block has one", () => {
  const block = (questionCount, thinkingLevel) => ({ questionType: "true_false", questionCount, positiveMarks: 1.5, thinkingLevel });
  const levelsOf = (...blocks) => computeAssessmentSummary({}, blocks).thinkingBreakdown.map(({ label, marks }) => [label, marks]);
  assert.deepEqual(levelsOf(block(2, ""), block(4)), []);
  assert.deepEqual(levelsOf(block(2, "analysis"), block(4, ""), block(1, "knowledge"), block(1, "analysis")), [
    ["Knowledge", 1.5],
    ["Analysis and above", 4.5],
    ["No preference", 6],
  ]);
});

test("describeBlockFocus names the settings and the thinking level", () => {
  assert.deepEqual(
    describeBlockFocus({ questionType: "multiple_choice", settings: { style: "scenario" }, difficulty: "easy", thinkingLevel: "application" }),
    ["Scenario", "Easy", "Application"]
  );
});

test("a long answer may take hours, and needs a word limit", () => {
  const check = (own) => {
    const block = { ...createBlockForType("long_answer"), ...own };
    return Object.keys(validateAssessmentBuilder({ title: "Biology", prompt: "x", maxAttempts: 1, externalLinks: [] }, [block]).errors);
  };
  assert.deepEqual(check({ durationPerQuestion: 10_800, settings: { wordLimit: 3000 } }), []);
  assert.deepEqual(check({ durationPerQuestion: 10_801 }), ["duration-0"]);
  for (const wordLimit of ["", 49, 3001, 99.5]) assert.deepEqual(check({ settings: { wordLimit } }), ["wordLimit-0"]);
  assert.deepEqual(check({ questionType: "matching", durationPerQuestion: 601 }), ["duration-0"]);
});

test("the form's own phrases name no subject, and anything typed may", () => {
  const blocks = [createBlockForType()];
  const isGeneral = (prompt, own = {}, list = blocks) => hasOnlyGeneralInstructions({ title: "Midterm", prompt, externalLinks: [], ...own }, list);
  for (const { starterPrompt } of ASSESSMENT_PRESETS) assert.equal(isGeneral(starterPrompt), true, starterPrompt);
  const general = [ASSESSMENT_PRESETS[0].starterPrompt, ...PROMPT_DIRECTIVE_CHIPS].join("\n");
  assert.equal(isGeneral(general), true);
  assert.equal(isGeneral(`${general}\nنظریہ اضافیت`), false);
  assert.equal(isGeneral("Newton's laws"), false);
  // Nothing at all is an error of its own.
  assert.equal(isGeneral("  "), false);

  assert.equal(isGeneral(general, { externalLinks: [DRIVE_FILE] }), false);
  assert.equal(isGeneral(general, { externalLinks: [DRIVE_FOLDER] }), true);
  assert.equal(isGeneral(general, {}, [{ ...blocks[0], instructions: "Use cases" }]), false);
  assert.equal(isGeneral(general, {}, [{ ...blocks[0], passage: "p1" }]), false);
  assert.equal(isGeneral(general, {}, [{ ...blocks[0], passage: "p1" }, blocks[0]]), true);
});

test("what the page finds itself is in the list too, in the order of the page", () => {
  const form = { title: "", prompt: "", maxAttempts: 0, externalLinks: [] };
  const blocks = [createBlockForType(), createBlockForType()];
  const extra = { "markingSet-1": "Choose a set.", audience: "Choose." };
  const { errors } = validateAssessmentBuilder(form, blocks, [], extra);
  assert.deepEqual(Object.keys(errors), ["title", "audience", "prompt", "markingSet-1", "maxAttempts"]);
  const complete = { title: "Physics", prompt: "Waves", maxAttempts: 1, externalLinks: [] };
  assert.equal(validateAssessmentBuilder(complete, blocks, [], extra).firstErrorId, "audience");
  assert.equal(validateAssessmentBuilder(complete, blocks).valid, true);
});
