import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { generateAnswerKeyDocx, generatePaperDocx } from "./docx.js";
import { getJpegSize } from "./docx/word-header.js";
import { buildPaperVersion } from "./pdf/versions.js";
import { LABELS, type PhysicalPaperOptions } from "./pdf/types.js";

const base: PhysicalPaperOptions = {
  instituteName: "City School",
  teacherName: "Teacher",
  subjectName: "Physics",
  paperDate: "2026-10-20",
  paperDuration: "1 Hour",
  totalMarks: 12,
  pageSize: "A4",
  versionCount: 3,
  questions: [
    ...Array.from({ length: 6 }, (_, i) => ({
      questionNumber: i + 1,
      questionText: `Item${i + 1}`,
      questionType: "multiple_choice",
      options: [`first${i + 1}`, `second${i + 1}`, `third${i + 1}`, `last${i + 1}`],
      correctAnswer: `last${i + 1}`,
      marks: 1,
    })),
    { questionNumber: 7, questionText: "Why is $x^2 \\le 5\\pi$?", questionType: "short_answer", correctAnswer: "SecretReason", marks: 5 },
    {
      questionNumber: 8,
      questionText: "Match",
      questionType: "matching",
      leftItems: ["Cat", "Dog", "Cow"],
      rightItems: ["Meow", "Bark", "Moo"],
      correctAnswer: '{"Cat":"Meow","Dog":"Bark","Cow":"Moo"}',
      marks: 1,
    },
  ],
};

async function read(changes: Partial<PhysicalPaperOptions> = {}, generate = generatePaperDocx) {
  const { file, unprintable } = await generate({ ...base, ...changes });
  const parts = unzipSync(new Uint8Array(file));
  const xml = strFromU8(parts["word/document.xml"]!);
  /** The text of every paragraph, with tabs as "|". */
  const lines = [...xml.matchAll(/<w:p>.*?<\/w:p>/gs)].map(([paragraph]) =>
    [...paragraph.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>|<w:tab\/>/g)].map((match) => match[1]?.replaceAll("&gt;", ">") ?? "|").join("")
  );
  return { xml, lines, all: lines.join("\n"), unprintable, parts };
}

describe("Word papers", () => {
  it.each([0, 1, 2])("have the questions and choices of version %i in the order of the PDF", async (version) => {
    const { all } = await read({ version });
    let from = 0;
    for (const section of buildPaperVersion(base.questions, version, LABELS["en"]!)) {
      for (const question of section.questions) {
        for (const text of [question.type === "multiple_choice" ? question.text : "", ...question.options]) {
          const at = all.indexOf(text, from);
          expect(at, text).toBeGreaterThanOrEqual(from);
          from = at;
        }
      }
    }
  });

  it("print statements on their own lines, a word bank and the extra items", async () => {
    const question = { questionNumber: 1, marks: 2 };
    const questions = [
      { ...question, questionText: "Which are correct?\nI. One\nII. Two\nIII. Three", questionType: "multiple_choice", options: ["I only", "I and II only"], correctAnswer: "I only" },
      { ...question, questionText: "A ____ and a ____.", questionType: "fill_in_the_blank", options: ["salt", "leaf", "sugar", "root"], correctAnswer: '["leaf","sugar"]' },
      { ...question, questionText: "Match", questionType: "matching", leftItems: ["Cat", "Dog"], rightItems: ["Meow", "Bark"], extraItems: ["Quack"], correctAnswer: '{"Cat":"Meow","Dog":"Bark"}' },
    ];
    const paper = await read({ questions });
    expect(paper.xml).toMatch(/<w:br\/>|I\. One<\/w:t>/);
    expect(paper.lines).toContain("Choose from these words: salt, leaf, sugar, root");
    expect(paper.all).toContain("Quack");
    const key = await read({ questions }, generateAnswerKeyDocx);
    expect(key.all).toContain("leaf | sugar");
    expect(key.all).not.toContain("Quack");
  });

  it("never contain the answers", async () => {
    const { parts } = await read();
    for (const [name, content] of Object.entries(parts)) {
      expect(strFromU8(content), name).not.toMatch(/SecretReason|Answer Key|-&gt;/);
    }
  });

  it("have a key whose letters match each version", async () => {
    const { all } = await read({}, generateAnswerKeyDocx);
    const pages = all.split("Answer Key").slice(1);
    expect(pages).toHaveLength(3);
    pages.forEach((page, version) => {
      for (const { questions } of buildPaperVersion(base.questions, version, LABELS["en"]!)) {
        for (const { number, answer } of questions) expect(page).toContain(`Q${number}. ${answer}`);
      }
    });
  });

  it("print formulas as symbols and report what is left", async () => {
    const { all, unprintable } = await read();
    expect(all).toContain("Why is x² ≤ 5π?");
    expect(unprintable).toEqual([]);
    const strange = await read({ questions: [{ ...base.questions[0]!, questionText: "\\weird{1}\u0001" }] });
    expect(strange.unprintable).toEqual(["\\weird"]);
    expect(strange.xml).not.toContain("\u0001");
  });

  it("leave one line for each mark", async () => {
    const { lines } = await read({ showMarksTable: true });
    expect(lines.filter((line) => line === "|")).toHaveLength(5);
    expect(lines).toContain("Marks Given");
  });

  it("follow the chosen columns and section starts", async () => {
    const columns = await read({ columns: 2, sectionStart: "column" });
    expect(columns.xml).toMatch(/<w:cols[^>]*w:num="2"/);
    expect(columns.xml.match(/<w:br w:type="column"\/>/g)).toHaveLength(2);
    const pages = await read({ columns: 2, sectionStart: "page", pageSize: "A5" });
    expect(pages.xml).not.toMatch(/w:num="2"/);
    expect(pages.xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(2);
  });

  it("read from the right in Urdu, with formulas from the left", async () => {
    const question = { ...base.questions[6]!, questionText: "ثابت کریں کہ x + 2 = 5 ہے۔" };
    const { xml, all } = await read({ language: "ur", questions: [question] });
    expect(xml).toMatch(/<w:sectPr>.*<w:bidi\/>/s);
    expect(all).toContain("سوال ۱:");
    expect(xml).toMatch(/<w:r><w:rPr>(?:(?!<w:rtl\/>).)*<\/w:rPr><w:t[^>]*>x \+ 2 = 5<\/w:t>/);
    const [paragraph] = xml.match(/<w:p>(?:(?!<w:p>).)*x \+ 2 = 5.*?<\/w:p>/s) ?? [];
    expect(paragraph).toContain("<w:bidi/>");
    expect(paragraph).toContain("<w:rtl/>");
  });
});

it("reads the size of a JPEG", () => {
  const header = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x20, 0x00, 0x40, 0x03];
  expect(getJpegSize(Buffer.from(header))).toEqual({ width: 64, height: 32 });
  expect(getJpegSize(Buffer.from([0xff, 0xd8]))).toBeNull();
});

it("prints a passage above its questions, and keeps it out of the answer key", async () => {
  const changes = {
    passages: [{ title: "The River", text: "It rises in the hills.\nIt ends in the sea." }],
    questions: [
      ...base.questions,
      { questionNumber: 9, questionText: "Put in order", questionType: "ordering", options: ["Sea", "Hills", "Plain"], correctAnswer: '["Hills","Plain","Sea"]', marks: 2, passage: 0 },
    ],
  };
  const { lines } = await read(changes);
  const from = lines.findIndex((line) => line.includes("Reading Passage"));
  expect(lines.slice(from, from + 5)).toEqual([
    "Section D: Reading Passage (2\u00A0marks)",
    "Read the passage, then answer question 9.",
    "The River",
    "It rises in the hills.",
    "It ends in the sea.",
  ]);
  expect(lines.slice(from).join("\n")).toContain("Number the items in the right order, starting with 1.");
  const key = await read(changes, generateAnswerKeyDocx);
  expect(key.all).toContain("Reading Passage");
  expect(key.all).not.toContain("It rises in the hills.");
});
