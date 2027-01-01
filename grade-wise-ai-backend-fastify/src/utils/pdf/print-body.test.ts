import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { generateAnswerKeyDocx, generatePaperDocx } from "../docx.js";
import { LABELS, type PaperQuestion } from "./types.js";
import { buildPaperVersion, type PrintedQuestion } from "./versions.js";

const make = (questionType: string, extra: Partial<PaperQuestion>): PaperQuestion => ({
  questionNumber: 1, questionText: `A ${questionType} question`, questionType, marks: 2, ...extra,
});
const print = (question: PaperQuestion, version = 0): PrintedQuestion =>
  buildPaperVersion([question], version, LABELS["en"]!)[0]!.questions[0]!;

const SELECT = make("multiple_select", { options: ["Iron", "Neon", "Gold", "Iodine"], correctAnswer: '["Gold","Iron"]' });
const ORDER = make("ordering", { options: ["c", "a", "d", "b"], correctAnswer: '["a","b","c","d"]' });
const GROUPS = make("categorizing", { leftItems: ["Cat", "Hen", "Dog"], rightItems: ["Mammals", "Birds"], correctAnswer: '{"Cat":"Mammals","Hen":"Birds","Dog":"Mammals"}' });
const NUMBER = make("numerical", { options: ["m/s"], correctAnswer: "12.5" });

describe("every version and its key agree", () => {
  it.each([0, 1, 2, 3])("version %i", (version) => {
    const select = print(SELECT, version);
    expect(select.correctIndexes?.map((index) => select.options[index]).sort()).toEqual(["Gold", "Iron"]);
    for (const index of select.correctIndexes ?? []) expect(select.answer).toContain(`${"ABCD"[index]}. ${select.options[index]}`);

    const order = print(ORDER, version);
    expect(order.options.join("")).not.toMatch(/ab|bc|cd/);
    const keyed = (order.answer ?? "").split(" | ");
    expect(keyed.map((text) => text.slice(3))).toEqual(["a", "b", "c", "d"]);
    for (const text of keyed) expect(order.options["ABCD".indexOf(text[0]!)]).toBe(text.slice(3));

    const groups = print(GROUPS, version);
    expect([...(groups.sorting?.items ?? [])].sort()).toEqual(["Cat", "Dog", "Hen"]);
    expect(groups.answer).toBe("Mammals: Cat, Dog | Birds: Hen");
  });

  it("shows the unit on the paper and the number in the key", () => {
    expect(print(NUMBER)).toMatchObject({ unit: "m/s", answer: "12.5 m/s", options: [] });
  });

  it("still prints a question whose key does not fit", () => {
    expect(print({ ...SELECT, correctAnswer: '["Copper"]' })).toMatchObject({ options: SELECT.options, answer: "Copper" });
    expect(print({ ...ORDER, correctAnswer: undefined }).options).toEqual(ORDER.options);
    expect(print({ ...GROUPS, correctAnswer: undefined }).answer).toBeUndefined();
  });
});

it("writes boxes, a table and an answer line into Word, and no answers", async () => {
  const options = {
    instituteName: "S", teacherName: "T", subjectName: "P", paperDate: "2026-10-20", paperDuration: "1", totalMarks: 8, pageSize: "A4" as const,
    questions: [SELECT, ORDER, GROUPS, NUMBER],
  };
  const read = async (generate: typeof generatePaperDocx) => {
    const { file } = await generate(options);
    const xml = strFromU8(unzipSync(new Uint8Array(file))["word/document.xml"]!);
    return { xml, text: [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((match) => match[1]).join("\n") };
  };
  const paper = await read(generatePaperDocx);
  for (const part of ["☐ A. Iron", "_____ A. ", "Items: ", "Birds", "Answer: ____________________ m/s", "Choose every right answer."]) {
    expect(paper.text).toContain(part);
  }
  expect(paper.text).not.toMatch(/12\.5|Mammals: /);
  expect((await read(generateAnswerKeyDocx)).text).toContain("12.5 m/s");
});
