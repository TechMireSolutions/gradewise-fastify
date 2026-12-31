import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_LIMITS } from "../../../../config/assessmentRules.js";
import {
  ASSESSMENT_PRESETS,
  formatDuration,
  classifyExternalLink,
  computeAssessmentSummary,
  validateAssessmentBuilder,
  createBlockForType,
  describeBlockFocus,
  hasPdfLink,
  toggleSuggestion,
} from "./assessmentBuilderUtils.js";

test("formatDuration renders seconds, minutes, and hours cleanly", () => {
  assert.strictEqual(formatDuration(0), "0s");
  assert.strictEqual(formatDuration(45), "45s");
  assert.strictEqual(formatDuration(120), "2m");
  assert.strictEqual(formatDuration(150), "2m 30s");
  assert.strictEqual(formatDuration(3600), "1h");
  assert.strictEqual(formatDuration(4500), "1h 15m");
});

test("classifyExternalLink categorizes Drive files, folders, web URLs, and invalid input", () => {
  assert.strictEqual(classifyExternalLink("").status, "empty");

  const driveFile = classifyExternalLink("https://drive.google.com/file/d/abc123/view?usp=sharing");
  assert.strictEqual(driveFile.status, "valid");
  assert.strictEqual(driveFile.kind, "google_drive");
  assert.strictEqual(driveFile.warning, null);

  const driveFolder = classifyExternalLink("https://drive.google.com/drive/folders/xyz789");
  assert.strictEqual(driveFolder.status, "valid");
  assert.strictEqual(driveFolder.kind, "google_drive_folder");
  assert.match(driveFolder.warning, /direct Google Drive PDF/i);

  const webHttp = classifyExternalLink("http://example.com/guide");
  assert.strictEqual(webHttp.status, "valid");
  assert.strictEqual(webHttp.kind, "web");
  assert.match(webHttp.warning, /https/i);

  const invalid = classifyExternalLink("not-a-url");
  assert.strictEqual(invalid.status, "invalid");
  assert.ok(invalid.error);

  const badProtocol = classifyExternalLink("ftp://example.com/file.pdf");
  assert.strictEqual(badProtocol.status, "invalid");
});

test("computeAssessmentSummary computes totals, mix percentages, and readiness", () => {
  const form = {
    title: "Algorithms Midterm",
    prompt: "Focus on graphs",
    maxAttempts: 2,
    externalLinks: ["https://drive.google.com/file/d/123/view"],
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
  assert.strictEqual(summary.validLinkCount, 1);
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
      preset.blocks
    );
    assert.strictEqual(result.valid, true, `Preset ${preset.id} failed: ${JSON.stringify(result.errors)}`);
  }
});

test("a Drive folder link alone is not a source the AI can use", () => {
  const form = { title: "Physics", prompt: "", maxAttempts: 1, externalLinks: ["https://drive.google.com/drive/folders/xyz789"] };
  const { blocks } = ASSESSMENT_PRESETS[0];

  assert.strictEqual(computeAssessmentSummary(form, blocks).hasValidSource, false);
  assert.ok(validateAssessmentBuilder(form, blocks).errors.prompt);

  const withFile = { ...form, externalLinks: [...form.externalLinks, "https://drive.google.com/file/d/abc123/view"] };
  assert.strictEqual(computeAssessmentSummary(withFile, blocks).validLinkCount, 1);
  assert.strictEqual(validateAssessmentBuilder(withFile, blocks).valid, true);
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

test("only Google Drive files count as PDF links", () => {
  assert.equal(hasPdfLink(["", "https://example.test/a"]), false);
  assert.equal(hasPdfLink(["https://drive.google.com/drive/folders/abc"]), false);
  assert.equal(hasPdfLink(["https://drive.google.com/file/d/abc/view"]), true);
});
