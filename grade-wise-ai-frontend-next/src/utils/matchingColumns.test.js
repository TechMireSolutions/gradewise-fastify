import assert from "node:assert/strict";
import test from "node:test";
import { extractMatchingColumns } from "./matchingColumns.js";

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
  });
  assert.deepEqual(extractMatchingColumns(question, "all"), {
    leftItems: ["Unit Testing"],
    rightItems: ["Testing components"],
  });
});

test("returns empty columns for malformed or missing matching data", () => {
  assert.deepEqual(extractMatchingColumns({ options: ["not json"] }, "en"), {
    leftItems: [],
    rightItems: [],
  });
  assert.deepEqual(extractMatchingColumns(null, "en"), { leftItems: [], rightItems: [] });
});
