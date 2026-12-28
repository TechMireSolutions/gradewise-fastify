import { describe, it, expect } from "vitest";
import { PassThrough } from "stream";
import zlib from "zlib";
import {
  generatePhysicalPaperPdf,
  validateAndProcessPdf,
  type PhysicalPaperOptions,
} from "./pdf.js";

describe("PDF Utility & Validation", () => {
  describe("validateAndProcessPdf", () => {
    it("flags empty or corrupt buffers (< 200 bytes)", () => {
      const smallBuf = Buffer.from("%PDF-1.4 header only");
      const result = validateAndProcessPdf(smallBuf);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain("Generated PDF stream is empty or corrupt (< 200 bytes)");
    });

    it("flags missing %PDF- magic signature", () => {
      const noHeader = Buffer.alloc(250, "a");
      noHeader.write("%%EOF", 240);
      const result = validateAndProcessPdf(noHeader);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain("Missing valid %PDF- magic signature header");
    });

    it("flags missing %%EOF trailer marker", () => {
      const noTail = Buffer.alloc(250, "b");
      noTail.write("%PDF-1.4", 0);
      const result = validateAndProcessPdf(noTail);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain("Truncated PDF structure: Missing %%EOF trailer marker");
    });

    it("validates paper options constraints (totalMarks and paperTime)", () => {
      const validPdf = Buffer.alloc(300, 0);
      validPdf.write("%PDF-1.4", 0);
      validPdf.write("%%EOF", 290);

      const invalidMarksResult = validateAndProcessPdf(validPdf, { totalMarks: 0 });
      expect(invalidMarksResult.isValid).toBe(false);
      expect(invalidMarksResult.issues).toContain("Total marks must be a positive numeric value");

      const emptyTimeResult = validateAndProcessPdf(validPdf, { paperTime: "   " });
      expect(emptyTimeResult.isValid).toBe(false);
      expect(emptyTimeResult.issues).toContain("Paper time field is empty or unformatted");
    });

    it("returns isValid true for structurally intact PDF with valid options", () => {
      const validPdf = Buffer.alloc(300, 0);
      validPdf.write("%PDF-1.4", 0);
      validPdf.write("%%EOF", 290);

      const result = validateAndProcessPdf(validPdf, {
        totalMarks: 50,
        paperTime: "10:00 AM",
      });

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });
  });

  describe("generatePhysicalPaperPdf", () => {
    it("generates a valid, readable PDF stream for standard paper options", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "GradeWise Academy",
        teacherName: "Dr. Alan Turing",
        subjectName: "Computer Science 101",
        paperDate: "2026-10-16",
        paperTime: "09:00 AM",
        paperDuration: "60 mins",
        totalMarks: 20,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "en",
        notes: "Answer all questions clearly.",
        questions: [
          {
            questionNumber: 1,
            questionText: "What is the time complexity of binary search?",
            questionType: "multiple_choice",
            options: ["O(1)", "O(log n)", "O(n)", "O(n^2)"],
            marks: 5,
          },
          {
            questionNumber: 2,
            questionText: "Define polymorphism in object-oriented programming.",
            questionType: "short_answer",
            marks: 15,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];

      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);

      const pdfBuffer = await streamPromise;

      expect(pdfBuffer.length).toBeGreaterThan(1000);
      const validation = validateAndProcessPdf(pdfBuffer, options);
      expect(validation.isValid).toBe(true);
      expect(validation.issues).toHaveLength(0);
    });

    it("renders all five question types in separate sections", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "GradeWise Academy",
        teacherName: "Prof. Ada Lovelace",
        subjectName: "General Science",
        paperDate: "2026-10-16",
        paperTime: "10:00 AM",
        paperDuration: "90 mins",
        totalMarks: 25,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "en",
        questions: [
          {
            questionNumber: 1,
            questionText: "Which planet is closest to the Sun?",
            questionType: "multiple_choice",
            options: ["Venus", "Mercury", "Mars", "Earth"],
            marks: 2,
          },
          {
            questionNumber: 2,
            questionText: "Water boils at 100 degrees Celsius at sea level.",
            questionType: "true_false",
            marks: 1,
          },
          {
            questionNumber: 3,
            questionText: "The chemical symbol for gold is _______.",
            questionType: "fill_in_the_blank",
            marks: 2,
          },
          {
            questionNumber: 4,
            questionText: "Explain photosynthesis in two sentences.",
            questionType: "short_answer",
            marks: 5,
          },
          {
            questionNumber: 5,
            questionText: "Match each element with its symbol.",
            questionType: "matching",
            leftItems: ["Hydrogen", "Oxygen", "Carbon"],
            rightItems: ["O", "C", "H"],
            marks: 15,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;

      const validation = validateAndProcessPdf(pdfBuffer, options);
      expect(validation.isValid).toBe(true);
      expect(pdfBuffer.length).toBeGreaterThan(2000);
    });

    it("generates Urdu exam PDF with NotoNastaliqUrdu font and all question types", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "گراڈوائز اکیڈمی",
        teacherName: "ڈاکٹر طارق محمود",
        subjectName: "اردو ادب",
        paperDate: "2026-10-16",
        paperTime: "09:00 AM",
        paperDuration: "2 گھنٹے",
        totalMarks: 20,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "ur",
        notes: "تمام سوالات کے جوابات خوشخط تحریر کریں۔",
        questions: [
          {
            questionNumber: 1,
            questionText: "پاکستان کا دارالحکومت کون سا شہر ہے؟",
            questionType: "multiple_choice",
            options: ["لاہور", "کراچی", "اسلام آباد", "پشاور"],
            marks: 2,
          },
          {
            questionNumber: 2,
            questionText: "علامہ اقبال ہمارے قومی شاعر ہیں۔",
            questionType: "true_false",
            marks: 1,
          },
          {
            questionNumber: 3,
            questionText: "اردو پاکستان کی _______ زبان ہے۔",
            questionType: "fill_in_the_blank",
            marks: 2,
          },
          {
            questionNumber: 4,
            questionText: "مرزا غالب کی شاعری کی دو خصوصیات بیان کریں۔",
            questionType: "short_answer",
            marks: 5,
          },
          {
            questionNumber: 5,
            questionText: "شعراء کو ان کی تصانیف سے ملائیں۔",
            questionType: "matching",
            options: [
              JSON.stringify({
                leftItems: ["علامہ اقبال", "مرزا غالب"],
                rightItems: ["دیوانِ غالب", "بانگِ درا"],
              }),
            ],
            marks: 10,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;

      const validation = validateAndProcessPdf(pdfBuffer, options);
      expect(validation.isValid).toBe(true);
      expect(pdfBuffer.toString("latin1")).toContain("NotoNastaliqUrdu");
    });

    it("appends Answer Key page, student info strip, and page numbers when enabled", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "GradeWise Academy",
        teacherName: "Dr. Hopper",
        subjectName: "Algorithms",
        paperDate: "2026-10-16",
        paperTime: "11:00 AM",
        paperDuration: "1 Hour",
        totalMarks: 10,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "en",
        includeAnswerKey: true,
        includeStudentInfo: true,
        groupBySection: false,
        showMarksPerQuestion: false,
        shortAnswerLines: 4,
        showPageNumbers: true,
        questions: [
          {
            questionNumber: 1,
            questionText: "What is 2 + 2?",
            questionType: "multiple_choice",
            options: ["3", "4", "5", "6"],
            correctAnswer: "4",
            marks: 2,
          },
          {
            questionNumber: 2,
            questionText: "Match the complexity.",
            questionType: "matching",
            leftItems: ["Binary Search", "Linear Search"],
            rightItems: ["O(n)", "O(log n)"],
            correctAnswer: JSON.stringify({ "Binary Search": "O(log n)", "Linear Search": "O(n)" }),
            marks: 8,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;

      const validation = validateAndProcessPdf(pdfBuffer, options);
      expect(validation.isValid).toBe(true);
      // Multiple pages (exam + answer key)
      const pageCountMatches = pdfBuffer.toString("latin1").match(/\/Type\s*\/Page\b/g);
      expect(pageCountMatches?.length ?? 0).toBeGreaterThanOrEqual(2);
    });

    it("renders two-column matching questions supplied as a JSON option string", async () => {
      const pairs = {
        left_items: ["Unit Testing", "Version Control", "Continuous Integration", "Debugging"],
        right_items: [
          "Records changes to files over time",
          "Identifies and removes errors",
          "Testing individual components in isolation",
          "Merges working copies to a shared mainline",
        ],
      };
      const options: PhysicalPaperOptions = {
        instituteName: "GradeWise Academy",
        teacherName: "Dr. Tariq",
        subjectName: "Software Engineering",
        paperDate: "2026-10-16",
        paperTime: "09:00 AM",
        paperDuration: "1 hour",
        totalMarks: 10,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "en",
        questions: [
          {
            questionNumber: 1,
            questionText: "Match the terms with their definitions.",
            questionType: "matching",
            options: [JSON.stringify(pairs)],
            correctAnswer: JSON.stringify({
              "Unit Testing": "Testing individual components in isolation",
              "Version Control": "Records changes to files over time",
              "Continuous Integration": "Merges working copies to a shared mainline",
              Debugging: "Identifies and removes errors",
            }),
            marks: 10,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;
      expect(validateAndProcessPdf(pdfBuffer, options).isValid).toBe(true);

      // Two text blocks on the same baseline with the right column starting
      // ~35% across the content width prove full-width 35/65 single-line rows.
      const streams = pdfBuffer.toString("latin1").match(/stream\r?\n[\s\S]*?\r?\nendstream/g) ?? [];
      const hasFullWidthPairs = streams.some((raw) => {
        const content = raw.replace(/^stream\r?\n/, "").replace(/\r?\nendstream$/, "");
        let decoded = content;
        try {
          decoded = zlib.inflateSync(Buffer.from(content, "latin1")).toString("latin1");
        } catch {
          // Uncompressed stream
        }
        const positions = [...decoded.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/g)].map((m) => ({
          x: Number(m[1]),
          y: Number(m[2]),
        }));
        return positions.some(
          (a) =>
            positions.some(
              (b) => Math.abs(a.y - b.y) < 0.01 && Math.abs(a.x - b.x) > 150 && Math.abs(a.x - b.x) < 195
            )
        );
      });
      expect(hasFullWidthPairs).toBe(true);
    });

    it("generates valid PDFs across Arabic (ar), Persian (fa), and mixed-script (all) languages", async () => {
      const cases: Array<{ language: string; subject: string; qText: string; answer: string }> = [
        {
          language: "ar",
          subject: "العلوم العامة",
          qText: "ما هي عاصمة المملكة العربية السعودية؟ (اختيار من متعدد)",
          answer: "الرياض",
        },
        {
          language: "fa",
          subject: "ادبیات فارسی",
          qText: "پایتخت ایران کدام شهر است؟",
          answer: "تهران",
        },
        {
          language: "all",
          subject: "Multilingual Exam",
          qText: "[EN] Capital of Pakistan | [UR] پاکستان کا دارالحکومت",
          answer: "Islamabad / اسلام آباد",
        },
      ];

      for (const c of cases) {
        const options: PhysicalPaperOptions = {
          instituteName: "GradeWise International",
          teacherName: "Dr. Tariq",
          subjectName: c.subject,
          paperDate: "2026-10-16",
          paperTime: "09:00 AM",
          paperDuration: "1 Hour",
          totalMarks: 10,
          pageSize: "A4",
          headerFontSize: 16,
          bodyFontSize: 11,
          language: c.language,
          includeAnswerKey: true,
          includeStudentInfo: true,
          showPageNumbers: true,
          questions: [
            {
              questionNumber: 1,
              questionText: c.qText,
              questionType: "short_answer",
              correctAnswer: c.answer,
              marks: 10,
            },
          ],
        };

        const stream = new PassThrough();
        const chunks: Buffer[] = [];
        const streamPromise = new Promise<Buffer>((resolve, reject) => {
          stream.on("data", (chunk: Buffer) => chunks.push(chunk));
          stream.on("end", () => resolve(Buffer.concat(chunks)));
          stream.on("error", reject);
        });

        generatePhysicalPaperPdf(options, stream);
        const pdfBuffer = await streamPromise;

        const validation = validateAndProcessPdf(pdfBuffer, options);
        expect(validation.isValid).toBe(true);
        expect(pdfBuffer.length).toBeGreaterThan(2000);
      }
    });

    it("renders mixed Urdu/English text without .notdef tofu boxes", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "\u06AF\u0631\u0627\u062F\u0648\u0627\u0626\u0632 \u0627\u06A9\u06CC\u062F\u0645\u06CC",
        teacherName: "Dr. Tariq",
        subjectName: "General Science",
        paperDate: "2026-10-16",
        paperTime: "09:00 AM",
        paperDuration: "2 \u06AF\u06BE\u0646\u0679\u06D2",
        totalMarks: 10,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "ur",
        notes: "All questions; include pH and CO2 units (20%).",
        questions: [
          {
            questionNumber: 1,
            questionText: "pH \u06A9\u06CC\u0627 \u06C1\u0648\u062A\u0627 \u06C1\u06D2\u061F [A] 7 [B] CO2",
            questionType: "multiple_choice",
            options: ["A. \u0644\u0627\u06C1\u0648\u0631", "B. CO2 = 20%"],
            correctAnswer: "A. \u0644\u0627\u06C1\u0648\u0631",
            marks: 10,
          },
        ],
        includeAnswerKey: true,
        showPageNumbers: true,
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;
      expect(validateAndProcessPdf(pdfBuffer, options).isValid).toBe(true);

      // PDFKit emits subset glyph IDs as 4-digit hex in content streams;
      // glyph 0 is .notdef (the empty tofu box). It also positions each glyph
      // with a Tm baseline y, which should match across Urdu/Latin runs.
      let glyphCount = 0;
      let notdefCount = 0;
      let fallbackBaselinesChecked = 0;
      for (const raw of pdfBuffer.toString("latin1").match(/stream\r?\n[\s\S]*?\r?\nendstream/g) ?? []) {
        const body = raw.replace(/^stream\r?\n/, "").replace(/\r?\nendstream$/, "");
        let decompressed: string;
        try {
          decompressed = zlib.inflateSync(Buffer.from(body, "latin1")).toString("latin1");
        } catch {
          continue;
        }
        if (!decompressed.includes("BT")) continue;
        for (const hex of decompressed.match(/<([0-9A-Fa-f]{4,})>/g) ?? []) {
          const digits = hex.slice(1, -1);
          if (digits.length % 4 !== 0) continue;
          for (let i = 0; i < digits.length; i += 4) {
            glyphCount += 1;
            if (parseInt(digits.slice(i, i + 4), 16) === 0) notdefCount += 1;
          }
        }

        const baselinesByFont = new Map<string, Set<number>>();
        let currentFont = "";
        for (const token of decompressed.matchAll(/\/(\w+) [\d.]+ Tf|1 0 0 1 [\d.]+ ([\d.]+) Tm/g)) {
          if (token[1]) {
            currentFont = token[1];
          } else if (token[2]) {
            if (!baselinesByFont.has(currentFont)) baselinesByFont.set(currentFont, new Set());
            baselinesByFont.get(currentFont)!.add(Number(token[2]));
          }
        }
        const primary = baselinesByFont.get("F2");
        const fallback = baselinesByFont.get("F3");
        if (primary && fallback) {
          const primaryList = [...primary];
          for (const y of fallback) {
            fallbackBaselinesChecked += 1;
            expect(primaryList.some((py) => Math.abs(py - y) < 0.3)).toBe(true);
          }
        }
      }
      expect(glyphCount).toBeGreaterThan(100);
      expect(notdefCount).toBe(0);
      expect(fallbackBaselinesChecked).toBeGreaterThan(0);
    });

    it("renders all-languages mixed Urdu/English/Arabic/Persian text with a Unicode font", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "GradeWise Academy",
        teacherName: "Dr. Tariq",
        subjectName: "Multilingual Exam",
        paperDate: "2026-10-16",
        paperTime: "09:00 AM",
        paperDuration: "2 hours",
        totalMarks: 10,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "all",
        notes: "pH 7; CO2 20% - \u062A\u0645\u0627\u0645 \u0633\u0648\u0627\u0644\u0627\u062A \u06A9\u06D2 \u062C\u0648\u0627\u0628\u0627\u062A \u0644\u06A9\u06BE\u06CC\u06DA\u06D4",
        questions: [
          {
            questionNumber: 1,
            questionText: "[UR] \u067E\u0627\u06A9\u0633\u062A\u0627\u0646 | [EN] Capital of Pakistan | [AR] \u0627\u0644\u0631\u064A\u0627\u0636 | [FA] \u062A\u0647\u0631\u0627\u0646",
            questionType: "short_answer",
            correctAnswer: "Islamabad / \u0627\u0633\u0644\u0627\u0645 \u0622\u0628\u0627\u062F",
            marks: 10,
          },
        ],
        includeAnswerKey: true,
        showPageNumbers: true,
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;
      expect(validateAndProcessPdf(pdfBuffer, options).isValid).toBe(true);
      expect(pdfBuffer.toString("latin1")).toContain("NotoSansArabic");
      expect(pdfBuffer.toString("latin1")).not.toContain("/BaseFont /Helvetica");
    });

    it("does not append extra blank pages when showPageNumbers is enabled on a single-page Urdu exam", async () => {
      const options: PhysicalPaperOptions = {
        instituteName: "جامعہ علمیہ",
        teacherName: "سید احمد علی نقوی",
        subjectName: "اخلاق شبر",
        paperDate: "2026-12-16",
        paperTime: "16:00",
        paperDuration: "20 منٹ",
        totalMarks: 40,
        pageSize: "A4",
        headerFontSize: 16,
        bodyFontSize: 11,
        language: "ur",
        includeAnswerKey: false,
        includeStudentInfo: true,
        showPageNumbers: true,
        questions: [
          {
            questionNumber: 1,
            questionText: "امام سجاد (ع) نے کیا فرمایا؟",
            questionType: "fill_in_the_blank",
            marks: 10,
          },
        ],
      };

      const stream = new PassThrough();
      const chunks: Buffer[] = [];
      const streamPromise = new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });

      generatePhysicalPaperPdf(options, stream);
      const pdfBuffer = await streamPromise;

      const validation = validateAndProcessPdf(pdfBuffer, options);
      expect(validation.isValid).toBe(true);
      const pageCountMatches = pdfBuffer.toString("latin1").match(/\/Type\s*\/Page\b/g);
      expect(pageCountMatches?.length ?? 0).toBe(1);
    });
  });
});
