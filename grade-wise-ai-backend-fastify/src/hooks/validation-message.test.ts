import { describe, expect, it } from "vitest";
import { toValidationMessage } from "./validation-message.js";

const issue = (instancePath: string, message: string, params = {}) => ({ instancePath, message, params });
const say = (...validation: object[]) => toValidationMessage({ validation });

describe("toValidationMessage", () => {
  it.each([
    [issue("/questionBlocks/1/questionCount", "Too big: expected number to be <=50", { origin: "number", maximum: 50 }), "Question block 2, question count must be at most 50."],
    [issue("/questionBlocks/0/positiveMarks", "Marks must be at least 0.01"), "Question block 1: Marks must be at least 0.01."],
    [issue("/externalLinks/2", "This is not a complete web address"), "Link 3: This is not a complete web address."],
    [issue("/title", "Too small: expected string to have >=1 characters", { origin: "string", minimum: 1 }), "Title cannot be empty."],
    [issue("/maxAttempts", "Invalid input: expected number, received NaN"), "Max attempts is missing or not valid."],
    [issue("/email", "Enter your email."), "Enter your email."],
    [issue("", "Invalid input: expected object, received null"), "The request is missing or not valid."],
  ])("%j", (problem, message) => expect(say(problem)).toBe(message));

  it("says one thing about each field, and at most three", () => {
    const problems = ["/a", "/a", "/b", "/c", "/d"].map((path, i) => issue(path, `Problem ${i}`));
    expect(say(...problems)).toBe("Problem 0. Problem 2. Problem 3.");
  });

  it("leaves other errors alone", () => {
    expect(toValidationMessage(new Error("x"))).toBeNull();
    expect(toValidationMessage(null)).toBeNull();
  });
});
