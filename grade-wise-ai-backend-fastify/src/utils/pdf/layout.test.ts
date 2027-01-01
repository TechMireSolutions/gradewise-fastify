import { PassThrough } from "stream";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { generateAnswerKeyPdf, generatePhysicalPaperPdf, type PhysicalPaperOptions } from "../pdf.js";
import { decodeLogo } from "./logo.js";
import { prepareRtlWord, reorderMixedLine, startsRtl, wrapRtlParagraph } from "./rtl-text.js";

const base: PhysicalPaperOptions = {
  instituteName: "City School",
  teacherName: "Teacher",
  subjectName: "Physics",
  paperDate: "2026-10-20",
  paperDuration: "1 Hour",
  totalMarks: 30,
  pageSize: "A4",
  questions: [
    ...Array.from({ length: 24 }, (_, i) => ({
      questionNumber: i + 1,
      questionText: `Item${i + 1} asks which of these long statements about motion is the correct one`,
      questionType: "multiple_choice",
      options: [`first${i + 1}`, "second", "third", `last${i + 1}`],
      correctAnswer: `last${i + 1}`,
      marks: 1,
    })),
    { questionNumber: 25, questionText: "Statement", questionType: "true_false", marks: 1 },
    { questionNumber: 26, questionText: "Reason", questionType: "short_answer", correctAnswer: "SecretReason", marks: 5 },
  ],
};

interface Word {
  page: number;
  x: number;
  y: number;
  text: string;
}

async function print(
  changes: Partial<PhysicalPaperOptions> = {},
  generate = generatePhysicalPaperPdf
): Promise<Word[]> {
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  stream.on("data", (chunk: Buffer) => chunks.push(chunk));
  generate({ ...base, ...changes }, stream);
  await new Promise((resolve) => stream.on("end", resolve));
  const pdf = await getDocument({ data: new Uint8Array(Buffer.concat(chunks)), verbosity: 0 }).promise;
  const words: Word[] = [];
  for (let page = 1; page <= pdf.numPages; page++) {
    const { items } = await (await pdf.getPage(page)).getTextContent();
    for (const item of items) {
      if ("str" in item && item.str.trim()) {
        words.push({ page, x: item.transform[4], y: item.transform[5], text: item.str });
      }
    }
  }
  return words;
}

const find = (words: Word[], text: string): Word => {
  const word = words.find((candidate) => candidate.text.includes(text));
  if (!word) throw new Error(`"${text}" was not printed`);
  return word;
};
const middle = 297;
const columnOf = (word: Word) => `${word.page}-${word.x < middle ? "left" : "right"}`;

describe("paper layout", () => {
  it("fills the left column and then the right one", async () => {
    const words = await print({ columns: 2 });
    const columns = base.questions.slice(0, 24).map((_, i) => columnOf(find(words, `Item${i + 1} `)));
    expect(columns[0]).toBe("1-left");
    expect(new Set(columns)).toContain("1-right");
    expect([...columns].sort()).toEqual(columns);
  });

  it("starts on the right for right-to-left papers", async () => {
    const words = await print({ columns: 2, language: "ur" });
    // Question numbers, such as "۱:", in the order they are printed.
    const questions = words.filter((word) => /^(?::[۰-۹]+|[۰-۹]+:)$/.test(word.text.trim())).map(columnOf);
    expect(questions[0]).toBe("1-right");
    expect(questions).toContain("1-left");
  });

  it("never separates a question from its choices", async () => {
    for (const changes of [{}, { columns: 2 as const }, { pageSize: "A5" as const, textSize: "large" as const }]) {
      const words = await print(changes);
      for (let i = 1; i <= 24; i++) {
        const question = find(words, `Item${i} `);
        const last = find(words, `last${i}`);
        expect(last.page).toBe(question.page);
        expect(last.y).toBeLessThan(question.y);
      }
    }
  });

  it("starts sections where asked", async () => {
    const short = { questions: base.questions.slice(22), columns: 2 as const };
    const start = async (sectionStart: PhysicalPaperOptions["sectionStart"], changes = {}) => {
      const words = await print({ ...short, ...changes, sectionStart });
      return ["Section A", "Section B", "Section C"].map((title) => columnOf(find(words, title)));
    };
    expect(await start("continue")).toEqual(["1-left", "1-left", "1-left"]);
    expect(await start("column")).toEqual(["1-left", "1-right", "2-left"]);
    expect(await start("page")).toEqual(["1-left", "2-left", "3-left"]);
    expect(await start("page", { columns: 1 })).toEqual(["1-left", "2-left", "3-left"]);
  });

  it("uses one column on A5", async () => {
    const words = await print({ pageSize: "A5", columns: 2 });
    const starts = new Set(words.filter((word) => word.text.startsWith("Q")).map((word) => Math.round(word.x)));
    expect(starts.size).toBe(1);
  });

  it("keeps the answers off the paper and prints them for every version in the key", async () => {
    const paper = await print({ versionCount: 2, version: 1, includeAnswerSheet: true });
    expect(paper.some((word) => /SecretReason|Answer Key/.test(word.text))).toBe(false);
    expect(paper.some((word) => word.text.includes("Answer Sheet"))).toBe(true);

    const key = await print({ versionCount: 2 }, generateAnswerKeyPdf);
    expect(find(key, "Version A").page).toBe(1);
    expect(find(key, "Version B").page).toBeGreaterThan(1);
    expect(key.filter((word) => word.text.includes("SecretReason"))).toHaveLength(2);
    expect(find(key, "Q1.").text).toBe("Q1. D. last1 (1 mark)");
  });

  it("says how many questions of a section to attempt", async () => {
    const words = await print({ sectionAttempts: { multiple_choice: 20 } });
    expect(find(words, "Section A").text).toContain("(20 marks)");
    expect(find(words, "Attempt any").text).toBe("Attempt any 20 of 24 questions.");
  });

  it("gives more lines to questions with more marks", async () => {
    const pagesWith = async (marks: number, shortAnswerLines?: number) => {
      const questions = Array.from({ length: 6 }, (_, i) => ({ questionNumber: i + 1, questionText: `Why${i}?`, questionType: "short_answer", marks }));
      return find(await print({ questions, shortAnswerLines }), "Why5?").page;
    };
    expect(await pagesWith(2)).toBe(1);
    expect(await pagesWith(12)).toBeGreaterThan(1);
    expect(await pagesWith(12, 0)).toBe(1);
  });

  it("prints the exam, the class, the marks table and a watermark on every page", async () => {
    const words = await print({ examTitle: "Mid-Term Exam", className: "9-B", showMarksTable: true, watermark: "SAMPLE" });
    expect(find(words, "Mid-Term Exam").page).toBe(1);
    expect(find(words, "Class:").text).toContain("9-B");
    expect(find(words, "Marks Given").page).toBe(1);
    const pages = Math.max(...words.map((word) => word.page));
    expect(pages).toBeGreaterThan(1);
    expect(words.filter((word) => word.text === "SAMPLE").map((word) => word.page)).toEqual(
      Array.from({ length: pages }, (_, index) => index + 1)
    );
  });

  it("adds each version's filled answer sheet to the key", async () => {
    const key = await print({ versionCount: 2, includeAnswerSheet: true }, generateAnswerKeyPdf);
    expect(key.filter((word) => word.text.includes("Answer Sheet — Answer Key"))).toHaveLength(2);
    const headings = key.filter((word) => word.text.startsWith("Section A"));
    expect(headings.map((word) => word.text)).toEqual(Array(2).fill("Section A: Multiple Choice Questions (24 marks)"));
    const plain = await print({ versionCount: 2 }, generateAnswerKeyPdf);
    expect(plain.some((word) => word.text.includes("Answer Sheet"))).toBe(false);
  });

  it("prints the time only when there is one", async () => {
    expect((await print()).some((word) => word.text.startsWith("Time:"))).toBe(false);
    expect((await print({ paperTime: "10:00" })).some((word) => word.text.startsWith("Time:"))).toBe(true);
  });

  it("prints the blank of an Urdu question", async () => {
    const questions = [
      { questionNumber: 1, questionText: "رفتار کو ________ کہتے ہیں۔", questionType: "fill_in_the_blank", marks: 1 },
    ];
    const words = await print({ language: "ur", questions });
    expect(words.some((word) => word.text.includes("___"))).toBe(true);
  });
});

describe("symbols", () => {
  const SYMBOLS = "√16 x² 5π ≤ ≥ ≠ ≈ ± × ÷ ∑ ∫ ∞ Δ Ω θ µ ° ½ ∈ ∪ → ⇌ H₂O 10⁻⁴";
  const printText = async (language: string, questionText: string) => {
    const questions = [{ questionNumber: 1, questionText, questionType: "short_answer", marks: 1 }];
    const words = await print({ language, questions });
    return words.map((word) => word.text).join("");
  };

  it("prints every symbol of science in every language", async () => {
    for (const language of ["en", "ur", "ar", "fa", "all"]) {
      const printed = await printText(language, SYMBOLS);
      const missing = [...SYMBOLS.replaceAll(" ", "")].filter((ch) => !printed.includes(ch) && !printed.includes(ch.normalize("NFKC")));
      expect([language, missing]).toEqual([language, []]);
    }
  });

  it("reports what it cannot print", () => {
    const questions = [{ questionNumber: 1, questionText: "A 🧪 and \\\\begin{matrix}".replace("\\\\", "\\"), questionType: "short_answer", marks: 1 }];
    const sink = new PassThrough().resume();
    expect(generatePhysicalPaperPdf({ ...base, questions }, sink)).toEqual(["\\begin", "🧪"]);
    expect(generatePhysicalPaperPdf(base, sink)).toEqual([]);
  });

  it("starts the answer sheet on a new sheet of paper", async () => {
    const words = await print({ questions: base.questions.slice(0, 2), includeAnswerSheet: true });
    expect(find(words, "Answer Sheet").page).toBe(3);
  });
});

describe("prepareRtlWord", () => {
  /** What a reader sees, since fontkit draws the word backwards. */
  const seen = (word: string) => [...prepareRtlWord(word)].reverse().join("");

  it.each([
    ["1947ء", "1947"], ["20ویں", "20"], ["3.5کلوگرام", "3.5"], ["12:30بجے", "12:30"], ["50%تک", "50%"],
    ["۱۹۴۷ء", "۱۹۴۷"], ["عام١٩٤٨", "١٩٤٨"], ["سال1404", "1404"], ["1,250روپے", "1,250"],
  ])("keeps the number in %s readable", (word, number) => {
    expect(seen(word)).toContain(number);
  });

  it("leaves a number without right-to-left letters alone, and mirrors quotes", () => {
    expect(prepareRtlWord("1947")).toBe("1947");
    expect(prepareRtlWord("«شہر»")).toBe("»شہر«");
  });
});

describe("reorderMixedLine", () => {
  it("reverses right-to-left words and leaves the rest in place", () => {
    expect(reorderMixedLine("Q1. قوت کی اکائی (1 mark)")).toBe("Q1. اکائی کی قوت (1 mark)");
    expect(startsRtl("16. قوت")).toBe(true);
    expect(startsRtl("Q1. قوت")).toBe(false);
    expect(reorderMixedLine("Only English here")).toBe("Only English here");
  });
});

describe("decodeLogo", () => {
  const toUrl = (bytes: Buffer) => `data:image/jpeg;base64,${bytes.toString("base64")}`;

  it("reads a JPEG and refuses anything else", () => {
    // Start of image, then a frame header for a 16 x 16 picture in three colors.
    const frame = [0xff, 0xc0, 0, 17, 8, 0, 16, 0, 16, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0];
    expect(decodeLogo(toUrl(Buffer.from([0xff, 0xd8, ...frame, 0xff, 0xd9]))).length).toBe(23);
    expect(() => decodeLogo(toUrl(Buffer.from("not an image")))).toThrow("could not be read");
    expect(() => decodeLogo(toUrl(Buffer.from([0xff, 0xd8, 0xff])))).toThrow("could not be read");
  });
});

it("puts the dot of a statement's mark on its left in text read from the right", () => {
  const measure = (text: string) => text.length;
  expect(wrapRtlParagraph(measure, "II. یہ درست ہے")[0]).toMatch(/ \.II$/);
  expect(wrapRtlParagraph(measure, "یہ درست ہے II")[0]).toMatch(/^II /);
});
