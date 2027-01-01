import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ existing: vi.fn(), set: vi.fn(), values: vi.fn() }));
vi.mock("../../db/index.js", () => {
  const trx = {
    select: () => ({
      from: () => ({ where: () => ({ limit: () => ({ for: async () => [mocks.existing()] }) }) }),
    }),
    update: () => ({
      set: (data: unknown) => {
        mocks.set(data);
        return { where: () => ({ returning: async () => [] }) };
      },
    }),
    insert: () => ({
      values: (data: { title: string }) => {
        mocks.values(data);
        return { returning: async () => [{ id: 2, ...data }], onConflictDoNothing: async () => undefined };
      },
    }),
  };
  return { db: { transaction: (work: (t: typeof trx) => unknown) => work(trx) } };
});
vi.mock("./assessments-common.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./assessments-common.js")>()),
  loadAssessmentForWriting: async () => mocks.existing(),
  loadQuestionBlocks: async () => [],
}));
vi.mock("./passages.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./passages.service.js")>()),
  loadPassages: async () => [],
}));

import { cloneAssessmentService, createAssessmentService, updateAssessmentService } from "./assessments-crud.service.js";

beforeEach(() => vi.clearAllMocks());

describe("updateAssessmentService", () => {
  it("refuses to remove the last source", async () => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, prompt: "Cells", externalLinks: null });
    await expect(updateAssessmentService(1, { prompt: "" }, 2, "instructor")).rejects.toMatchObject({
      statusCode: 422,
    });
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("lets the prompt go only when every block has its own instructions", async () => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, prompt: "Cells", externalLinks: null });
    const block = { questionType: "short_answer" as const, questionCount: 2, durationPerQuestion: 60, numOptions: 4, leftCount: 3, rightCount: 4, positiveMarks: 1, negativeMarks: 0 };
    const save = (...instructions: Array<string | null>) =>
      updateAssessmentService(1, { prompt: "", questionBlocks: instructions.map((text) => ({ ...block, instructions: text })) }, 2, "instructor");
    await expect(save("Enzymes", null)).rejects.toMatchObject({ statusCode: 422 });
    expect(mocks.set).not.toHaveBeenCalled();
    await save("Enzymes", "Cells").catch(() => {});
    expect(mocks.set).toHaveBeenCalled();
  });

  it("lets the prompt go while links remain", async () => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, prompt: "Cells", externalLinks: ["https://a.test"] });
    await updateAssessmentService(1, { prompt: "" }, 2, "instructor").catch(() => {});
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ prompt: "" }));
  });
});

describe("the closing time", () => {
  it("must come after the opening time that is already saved", async () => {
    const opensAt = new Date("2027-01-04T04:00:00Z");
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, prompt: "Cells", externalLinks: null, opensAt });
    await expect(updateAssessmentService(1, { closesAt: opensAt }, 2, "instructor")).rejects.toMatchObject({ statusCode: 422 });
    expect(mocks.set).not.toHaveBeenCalled();
    await updateAssessmentService(1, { closesAt: new Date("2027-01-04T05:00:00Z") }, 2, "instructor").catch(() => {});
    expect(mocks.set).toHaveBeenCalled();
  });
});

describe("editing an assessment that changed meanwhile", () => {
  it.each([[3, 409], [4, null], [undefined, null]])("revision %s of 4", async (revision, statusCode) => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, prompt: "Cells", externalLinks: null, revision: 4 });
    const failure = await updateAssessmentService(1, { title: "New", revision }, 2, "instructor").catch((e: unknown) => e);
    if (statusCode) {
      expect(failure).toMatchObject({ statusCode });
      expect(mocks.set).not.toHaveBeenCalled();
    } else {
      expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ title: "New", revision: 5 }));
    }
  });
});

describe("the owner of a new assessment", () => {
  const enrolled = { assessmentId: 2, studentId: 9 };

  it("is enrolled when it is created", async () => {
    await createAssessmentService({ title: "Cells", prompt: "Cells", questionBlocks: [], passages: [] } as unknown as Parameters<typeof createAssessmentService>[0], { id: 9, role: "instructor" });
    expect(mocks.values).toHaveBeenCalledWith(enrolled);
  });

  it("is whoever made the copy, not the owner of the original", async () => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 3, title: "Cells" });
    await cloneAssessmentService(1, 9, "admin");
    expect(mocks.values).toHaveBeenCalledWith(enrolled);
    expect(mocks.values).not.toHaveBeenCalledWith(expect.objectContaining({ studentId: 3 }));
  });
});

describe("cloneAssessmentService", () => {
  it("keeps the copy's title within what the form accepts", async () => {
    mocks.existing.mockReturnValue({ id: 1, instructorId: 2, title: "x".repeat(200) });
    const copy = await cloneAssessmentService(1, 2, "instructor");
    expect(copy.title).toHaveLength(200);
    expect(copy.title.startsWith("Clone of x")).toBe(true);
  });
});
