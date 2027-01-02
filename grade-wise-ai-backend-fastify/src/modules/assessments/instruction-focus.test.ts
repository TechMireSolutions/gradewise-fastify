import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.generateContent }));
vi.mock("../../lib/redis.js", () => ({ getRedis: () => null }));

import { applyFocus, findContentFocus, readFocusReply } from "./instruction-focus.js";
import { planQuestions } from "./question-batches.js";
import { assignPagesToBlocks, type SourcePage } from "./source-pages.js";

let book = 0;
/** A new book each time, because answers are kept by content. */
const makePages = (count: number): SourcePage[] => {
  book += 1;
  return Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, text: `Book ${book}, page ${i + 1}` }));
};
const focusOf = (topics: Array<{ about: string; count: number | null; pages: number[]; with?: number[] }>, extra = {}) => ({ topics: topics.map((topic) => ({ with: [], ...topic })), avoid: [], connections: 0, ...extra });
/** The page of each question, as it is chosen in an exam. */
const choose = (pages: SourcePage[], blocks: Array<{ questionCount: number; pageFrom?: number; pageTo?: number }>, focus: Parameters<typeof applyFocus>[2]) => {
  const { wishes, questions } = applyFocus(pages, blocks, focus);
  const { assignments, coverage } = assignPagesToBlocks(pages, blocks, Math.random, wishes);
  return { numbers: assignments.map(({ pageNumber }) => pageNumber), questions, warning: coverage.warning };
};

beforeEach(() => {
  mocks.generateContent.mockReset();
});

describe("following the topics of the instructions", () => {
  it("takes every question from the pages about the only topic", () => {
    for (let run = 0; run < 30; run++) {
      const { numbers, warning } = choose(makePages(15), [{ questionCount: 3 }], { exam: focusOf([{ about: "fasting", count: null, pages: [1, 6, 8, 11] }]) });
      expect(numbers.every((number) => [2, 7, 9, 12].includes(number))).toBe(true);
      expect(warning).toBeUndefined();
    }
  });

  it("tells the instructor when too few pages are about the topic, or none", () => {
    const few = choose(makePages(15), [{ questionCount: 5 }], { exam: focusOf([{ about: "fasting", count: null, pages: [8] }]) });
    expect(few.numbers).toEqual([9, 9, 9, 9, 9]);
    expect(few.warning).toContain("Only 1 part of the content seems to be about “fasting”");
    const none = choose(makePages(15), [{ questionCount: 5 }], { exam: focusOf([{ about: "chess", count: null, pages: [] }]) });
    expect(new Set(none.numbers).size).toBe(5);
    expect(none.warning).toContain("No page seems to be about “chess”");
  });

  it("gives an exact number of questions to a topic, spread over the exam, and no others", () => {
    for (let run = 0; run < 30; run++) {
      const { numbers, questions } = choose(makePages(40), [{ questionCount: 15 }, { questionCount: 10 }], { exam: focusOf([{ about: "Imam Ali", count: 2, pages: [7, 8] }]) });
      const own = questions.flatMap(({ topic }, i) => (topic ? [i] : []));
      expect(own).toHaveLength(2);
      expect(own[0]).toBeLessThan(15);
      expect(own[1]).toBeGreaterThanOrEqual(15);
      expect(numbers.flatMap((number, i) => ([8, 9].includes(number) ? [i] : []))).toEqual(own);
    }
  });

  it("divides an exam between topics", () => {
    const { questions } = choose(makePages(20), [{ questionCount: 10 }], { exam: focusOf([{ about: "A", count: 5, pages: [0, 1, 2, 3, 4] }, { about: "B", count: 9, pages: [10, 11, 12, 13, 14] }]) });
    expect(questions.map(({ topic }) => topic).filter((topic) => topic === "A")).toHaveLength(5);
    expect(questions.map(({ topic }) => topic).filter((topic) => topic === "B")).toHaveLength(5);
  });

  it("lets the topic of a block win over that of the exam, and a page range over both", () => {
    const { numbers, warning } = choose(
      makePages(20),
      [{ questionCount: 2 }, { questionCount: 2 }, { questionCount: 2, pageFrom: 15, pageTo: 18 }],
      { exam: focusOf([{ about: "A", count: null, pages: [0, 1, 2] }]), B2: focusOf([{ about: "B", count: null, pages: [9, 10] }]) }
    );
    expect(numbers.slice(0, 2).every((number) => number <= 3)).toBe(true);
    expect([...numbers.slice(2, 4)].sort((a, b) => a - b)).toEqual([10, 11]);
    expect(numbers.slice(4).every((number) => number >= 15 && number <= 18)).toBe(true);
    expect(warning).toContain("No page on pages 15-18 seems to be about “A”");
  });

  it("leaves out forbidden pages, also in a block that keeps the topic of the exam", () => {
    for (let run = 0; run < 30; run++) {
      const { numbers } = choose(makePages(8), [{ questionCount: 2 }, { questionCount: 2 }], {
        exam: focusOf([{ about: "A", count: null, pages: [0, 1, 2, 3, 4, 5] }], { avoid: [0] }),
        B2: focusOf([], { avoid: [1] }),
      });
      expect(numbers).not.toContain(1);
      expect(numbers.slice(2)).not.toContain(2);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(6);
      expect(new Set(numbers).size).toBe(4);
    }
  });

  it("connects exactly the questions that must compare two named topics, with a page about the second", () => {
    const pages = makePages(20);
    const blocks = [{ questionType: "short_answer", questionCount: 10 }];
    for (let run = 0; run < 30; run++) {
      const { wishes, questions: focus } = applyFocus(pages, blocks, { exam: focusOf([{ about: "A and B", count: 2, pages: [2, 3], with: [12, 13] }]) });
      const { assignments } = assignPagesToBlocks(pages, blocks, Math.random, wishes);
      const requests = planQuestions({ blocks, assignments, focus, language: "en" }).flat();
      const pairs = requests.filter(({ topic }) => topic).map(({ page, connectWith }) => [page?.pageNumber, (connectWith as SourcePage).pageNumber]);
      expect(pairs.map(([own]) => own).sort()).toEqual([3, 4]);
      expect(pairs.every(([, other]) => other === 13 || other === 14)).toBe(true);
      const others = requests.filter(({ topic }) => !topic);
      expect(others.some(({ connectWith }) => connectWith)).toBe(false);
      expect(others.some(({ page }) => [3, 4, 13, 14].includes(page?.pageNumber ?? 0))).toBe(false);
    }
  });

  it("connects the last questions of the exam or block that asks for it", () => {
    const connected = (focus: Parameters<typeof applyFocus>[2]) =>
      applyFocus(makePages(9), [{ questionCount: 3 }, { questionCount: 3 }], focus).questions.map(({ isConnected }) => Boolean(isConnected));
    expect(connected({ exam: focusOf([], { connections: 2 }) })).toEqual([false, false, false, false, true, true]);
    expect(connected({ B1: focusOf([], { connections: 9 }) })).toEqual([true, true, true, false, false, false]);
  });
});

describe("reading the instructions", () => {
  const reply = JSON.stringify({ exam: { topics: [{ about: "روزہ", count: null, pages: ["P2", "P9", "P99"] }], avoid: [], connect: null } });

  it("reads page ids, counts and connections, and refuses an incomplete reply", () => {
    expect(readFocusReply(JSON.parse(reply), ["exam"], 15)).toEqual({ exam: { topics: [{ about: "روزہ", count: null, pages: [1, 8], with: [] }], avoid: [], connections: 2 } });
    expect(readFocusReply(JSON.parse(reply), ["exam", "B1"], 15)).toBeNull();
    expect(readFocusReply("no", ["exam"], 15)).toBeNull();
  });

  it("asks once for the same content and instructions, with the key of the exam", async () => {
    mocks.generateContent.mockResolvedValue(reply);
    const pages = makePages(15);
    const key = { provider: "gemini", apiKey: "k", model: "m" } as const;
    const ask = () => findContentFocus(pages, [{ questionCount: 4, instructions: " " }], "صرف روزے کے احکام", key);
    const [first] = await Promise.all([ask(), ask()]);
    await ask();
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    expect(mocks.generateContent.mock.calls[0]?.[0]).toContain('"exam", for 4 questions: "صرف روزے کے احکام"');
    expect(mocks.generateContent.mock.calls[0]?.[1]).toMatchObject({ ephemeralProvider: key });
    expect([...(first.wishes[0]?.pages ?? [])].map(({ pageNumber }) => pageNumber)).toEqual([2, 9]);
  });

  it("costs nothing without instructions or without a choice of pages", async () => {
    await findContentFocus(makePages(5), [{ questionCount: 4 }], "  ");
    await findContentFocus(makePages(1), [{ questionCount: 4 }], "Only fasting");
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it("goes on with all pages and a warning when the AI fails, without paying again at once", async () => {
    mocks.generateContent.mockRejectedValue(new Error("down"));
    const pages = makePages(5);
    const ask = () => findContentFocus(pages, [{ questionCount: 4 }], "Only fasting");
    expect(await ask()).toMatchObject({ wishes: [], questions: [], warning: expect.stringContaining("could not match the pages") });
    await ask();
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
  });
});

describe("comparisons", () => {
  const read = (topic: object, connect: number) => readFocusReply({ exam: { topics: [{ about: "A, B", count: 2, ...topic }], avoid: [], connect } }, ["exam"], 9)?.["exam"];

  it("pairs the pages when a reply puts both subjects into one list", () => {
    expect(read({ pages: ["P1", "P2"], compares: true, with: [] }, 2)).toMatchObject({ topics: [{ pages: [0, 1], with: [0, 1] }], connections: 0 });
    expect(read({ pages: ["P1"], compares: true, with: ["P2"] }, 1)).toMatchObject({ topics: [{ pages: [0], with: [1] }], connections: 1 });
    expect(read({ pages: ["P1", "P2"], compares: false, with: [] }, 0)).toMatchObject({ topics: [{ with: [] }] });
  });

  it("takes no notice of a topic that every page is about", () => {
    const pages = makePages(4);
    const all = pages.map((_page, i) => i);
    const { wishes } = applyFocus(pages, [{ questionCount: 3 }], { exam: focusOf([{ about: "everyday life", count: null, pages: all }]) });
    expect(wishes.every((wish) => !wish?.pages)).toBe(true);
  });
});
