import assert from "node:assert/strict";
import test from "node:test";
import { extractMatchingColumns, alignMatchingRows, buildMatchingAnswerMap } from "./matchingColumns.js";

test("parses matching columns from the JSON string stored in options[0]", () => {
  const question = {
    question_type: "matching",
    left_items: ["Unit Testing", "Version Control", "Continuous Integration", "Debugging"],
    right_items: [
      "The practice of merging all developer working copies to a shared mainline frequently",
      "The process of identifying and removing errors from computer hardware or software",
      "Testing individual components or functions of an application in isolation",
      "A system that records changes to a file or set of files over time so you can recall specific versions later",
    ],
    options: [
      JSON.stringify({
        leftItems: ["Unit Testing", "Version Control", "Continuous Integration", "Debugging"],
        rightItems: [
          "The practice of merging all developer working copies to a shared mainline frequently",
          "The process of identifying and removing errors from computer hardware or software",
          "Testing individual components or functions of an application in isolation",
          "A system that records changes to a file or set of files over time so you can recall specific versions later",
        ],
      }),
    ],
  };

  const { leftItems, rightItems } = extractMatchingColumns(question, "en");
  assert.equal(leftItems.length, 4);
  assert.equal(rightItems.length, 4);
  assert.equal(leftItems[0], "Unit Testing");
  assert.match(rightItems[3], /records changes to a file/);
});

test("prefers localized translation columns when available", () => {
  const question = {
    question_type: "matching",
    left_items: ["Unit Testing"],
    right_items: ["Testing components"],
    translations: {
      ur: {
        left_items: ["یونٹ ٹیسٹنگ"],
        right_items: ["اجزاء کی جانچ"],
      },
    },
  };

  assert.deepEqual(extractMatchingColumns(question, "ur"), {
    leftItems: ["یونٹ ٹیسٹنگ"],
    rightItems: ["اجزاء کی جانچ"],
    extraItems: [],
  });
  assert.deepEqual(extractMatchingColumns(question, "all"), {
    leftItems: ["Unit Testing"],
    rightItems: ["Testing components"],
    extraItems: [],
  });
});

test("returns empty columns for malformed or missing matching data", () => {
  assert.deepEqual(extractMatchingColumns({ options: ["not json"] }, "en"), {
    leftItems: [],
    rightItems: [],
    extraItems: [],
  });
  assert.deepEqual(extractMatchingColumns(null, "en"), { leftItems: [], rightItems: [], extraItems: [] });
});

test("aligns right items to matched left items and drops excess rows", () => {
  const question = {
    question_type: "matching",
    left_items: ["Alpha", "Beta", "Gamma"],
    right_items: ["Beta definition", "Extra definition", "Gamma definition", "Alpha definition"],
    correct_answer: JSON.stringify({
      Alpha: "Alpha definition",
      Beta: "Beta definition",
      Gamma: "Gamma definition",
    }),
  };

  const { leftItems, rightItems } = alignMatchingRows(question, "en");
  assert.deepEqual(leftItems, ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(rightItems, ["Alpha definition", "Beta definition", "Gamma definition"]);
});

test("parses 1-A style answer keys and combined language-tagged items", () => {
  const question = {
    question_type: "matching",
    left_items: ["[EN] Term 1 | [UR] اصطلاح 1", "[EN] Term 2 | [UR] اصطلاح 2"],
    right_items: ["[EN] Definition 2 | [UR] تعریف 2", "[EN] Definition 1 | [UR] تعریف 1"],
    correct_answer: "1-B, 2-A",
  };
  const { leftItems, rightItems } = alignMatchingRows(question, "ur");
  assert.deepEqual(leftItems, ["اصطلاح 1", "اصطلاح 2"]);
  assert.deepEqual(rightItems, ["تعریف 1", "تعریف 2"]);
});

test("buildMatchingAnswerMap stores the edited 1-to-1 pair mapping", () => {
  const left = ["Alpha", "Beta"];
  const right = ["Beta definition", "Alpha definition"];
  const answer = buildMatchingAnswerMap(left, right);
  assert.deepEqual(JSON.parse(answer), {
    Alpha: "Beta definition",
    Beta: "Alpha definition",
  });
  const aligned = alignMatchingRows({ leftItems: left, rightItems: right, correct_answer: answer }, "en");
  assert.deepEqual(aligned.leftItems, left);
  assert.deepEqual(aligned.rightItems, right);
});

test("keeps extra items of the right column apart from the matches", () => {
  const right = ["1", "2", "3"];
  // A teacher's copy has the matches and the extra items, a student's one sorted column.
  const stored = { options: [JSON.stringify({ leftItems: ["a", "b"], rightItems: ["1", "3"], extraItems: ["2"] })], correct_answer: '{"a":"3","b":"1"}' };
  assert.deepEqual(alignMatchingRows(stored), { leftItems: ["a", "b"], rightItems: ["3", "1"], extraItems: ["2"] });
  const shown = alignMatchingRows({ options: [JSON.stringify({ leftItems: ["a", "b"], rightItems: right })] });
  assert.deepEqual([...shown.rightItems, ...shown.extraItems], right);
});
