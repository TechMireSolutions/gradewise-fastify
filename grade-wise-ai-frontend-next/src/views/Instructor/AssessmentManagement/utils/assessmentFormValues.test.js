import test from "node:test";
import assert from "node:assert/strict";
import {
  changeBlockField,
  makeBlockEntry,
  settleBlockField,
  toBlockPayload,
} from "./assessmentFormValues.js";
import { QUESTION_TYPE_NAMES } from "../../../../config/questionTypes/index.js";
import { createBlockForType, getTypeMeta } from "./questionBlockTypes.js";

const meta = getTypeMeta("multiple_choice");

test("negative marks are never above zero", () => {
  const settle = (value) =>
    settleBlockField({ questionType: "multiple_choice", negativeMarks: value }, "negativeMarks").negativeMarks;
  assert.equal(settle("0.5"), -0.5);
  assert.equal(settle(-1), -1);
  for (const blank of ["", "-", "-.", "-0.", "abc", null, undefined, 0]) {
    assert.ok(Object.is(settle(blank), 0), `expected 0 for ${blank}`);
  }
});

test("positive marks fall back to the type's default", () => {
  const settle = (value) =>
    settleBlockField({ questionType: "multiple_choice", positiveMarks: value }, "positiveMarks").positiveMarks;
  assert.equal(settle("2.5"), 2.5);
  assert.equal(settle("-3"), 3);
  for (const blank of ["", "-", "abc", null, undefined]) {
    assert.equal(settle(blank), meta.defaultPositiveMarks);
  }
});

test("changing the type switches only an untouched duration", () => {
  const block = makeBlockEntry({ questionType: "multiple_choice" });
  assert.equal(
    changeBlockField(block, "questionType", "matching").durationPerQuestion,
    getTypeMeta("matching").defaultDuration
  );
  const edited = { ...block, durationPerQuestion: 777 };
  assert.equal(changeBlockField(edited, "questionType", "matching").durationPerQuestion, 777);
});

test("matching blocks keep both sides equal", () => {
  const changed = changeBlockField({ questionType: "matching" }, "leftCount", "6");
  assert.equal(changed.rightCount, "6");
  const payload = toBlockPayload(changed);
  assert.equal(payload.leftCount, 6);
  assert.equal(payload.rightCount, 6);
});

test("a block's AI settings survive a draft, a saved assessment and a change of type", () => {
  const own = { instructions: "Use cases", difficulty: "hard", pageFrom: 4, pageTo: 9 };
  const fromApi = makeBlockEntry({ id: 1, question_type: "short_answer", ...own, page_from: 4, page_to: 9, pageFrom: undefined, pageTo: undefined });
  for (const block of [fromApi, makeBlockEntry(own), changeBlockField(fromApi, "questionType", "matching")]) {
    const { instructions, difficulty, pageFrom, pageTo } = toBlockPayload(block);
    assert.deepEqual({ instructions, difficulty, pageFrom, pageTo }, own);
  }
});

test("AI settings left empty are sent as nothing", () => {
  const { instructions, difficulty, pageFrom, pageTo } = toBlockPayload(makeBlockEntry({ instructions: "  " }));
  assert.deepEqual([instructions, difficulty, pageFrom, pageTo], [null, null, null, null]);
});

test("a number outside the limits stays as typed, for its error to explain", () => {
  const settle = (field, value) => settleBlockField({ questionType: "multiple_choice", [field]: value }, field)[field];
  assert.equal(settle("questionCount", "500"), 500);
  assert.equal(settle("questionCount", ""), meta.defaultCount);
  assert.equal(settle("durationPerQuestion", "5"), 5);
  assert.deepEqual(["12", "3.7", "0", "99999", "", "abc"].map((value) => settle("pageTo", value)), [12, 3.7, 0, 99_999, "", ""]);
});

test("only a block that is already saved is sent with its id", () => {
  assert.equal(toBlockPayload(makeBlockEntry({ id: 7, question_type: "matching" })).id, 7);
  assert.equal("id" in toBlockPayload(makeBlockEntry({ questionType: "matching" })), false);
});

test("new blocks start with the settings of their type, and saved ones keep having none", () => {
  const fresh = makeBlockEntry({ questionType: "matching" });
  assert.deepEqual(toBlockPayload(fresh).settings, { extraItems: 1 });
  assert.equal(toBlockPayload(makeBlockEntry({ question_type: "matching", settings: null })).settings, null);
  const changed = changeBlockField(fresh, "questionType", "fill_in_the_blank");
  assert.deepEqual(changed.settings, { blanks: 1, wordBank: false });
  assert.equal(toBlockPayload(changed).settings, null);
});

test("an assertion with a reason is sent with four options, whatever was typed before", () => {
  const block = { ...makeBlockEntry({ questionType: "multiple_choice" }), numOptions: "", settings: { style: "assertion_reason" } };
  assert.equal(toBlockPayload(block).numOptions, 4);
});

test("the thinking level goes to the API and back", () => {
  assert.equal(toBlockPayload(makeBlockEntry({ question_type: "true_false", thinking_level: "analysis" })).thinkingLevel, "analysis");
  assert.equal(toBlockPayload(makeBlockEntry({})).thinkingLevel, null);
});

test("types that share the number of options each keep their own limits", () => {
  const { numOptions } = createBlockForType("multiple_choice");
  assert.equal(numOptions, 4);
  assert.equal(createBlockForType("multiple_select").numOptions, 5);
  assert.equal(makeBlockEntry({ questionType: "multiple_select" }).numOptions, 5);
  const change = (from) => changeBlockField({ ...createBlockForType("multiple_choice"), numOptions: from }, "questionType", "multiple_select").numOptions;
  assert.deepEqual([change(2), change(4), change("6")], [5, 4, "6"]);
});

test("the new types are sent with their settings and marking", () => {
  const send = (type, own) => {
    const { settings, marking } = toBlockPayload({ ...createBlockForType(type), ...own });
    return { settings, marking };
  };
  assert.deepEqual(send("multiple_select"), { settings: null, marking: { partial: true } });
  assert.deepEqual(send("ordering"), { settings: { items: 5 }, marking: { partial: true } });
  assert.deepEqual(send("categorizing"), { settings: { groups: 3, groupItems: 8 }, marking: { partial: true } });
  assert.deepEqual(send("numerical", { marking: { margin: { kind: "amount", value: "0.25" } } }), {
    settings: null,
    marking: { margin: { kind: "amount", value: 0.25 } },
  });
});

test("a new block of any type is the same text after it was stored and read again", () => {
  // The ids are new each time, and drafts are compared without those of the blocks.
  const toText = (block) => JSON.stringify(block, (key, value) => (key === "id" ? undefined : value));
  for (const type of QUESTION_TYPE_NAMES) {
    const text = toText(createBlockForType(type));
    assert.equal(toText(makeBlockEntry(JSON.parse(text))), text, type);
  }
});

test("a long answer starts with its own number, marks, time and word limit", () => {
  const block = changeBlockField({ ...createBlockForType(), durationPerQuestion: "90" }, "questionType", "long_answer");
  assert.deepEqual([block.questionCount, block.positiveMarks, block.durationPerQuestion, block.settings], [1, 10, 1800, { wordLimit: 300 }]);
  // An hour is too long for a choice between four answers.
  assert.equal(changeBlockField({ ...block, durationPerQuestion: 3600 }, "questionType", "matching").durationPerQuestion, 90);
  assert.deepEqual(settleBlockField({ ...block, settings: { wordLimit: "" } }, "wordLimit").settings, { wordLimit: 300 });
  assert.deepEqual(settleBlockField({ ...block, settings: { wordLimit: "10" } }, "wordLimit").settings, { wordLimit: 10 });
});
