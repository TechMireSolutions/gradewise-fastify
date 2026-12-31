import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ load: vi.fn(), view: vi.fn(), rows: vi.fn(), set: vi.fn(), values: vi.fn(), remove: vi.fn() }));
vi.mock("../../db/index.js", () => {
  /** Stands in for any query: every step returns it, and waiting for it gives the next rows. */
  const query = () => {
    const step: Record<string, unknown> = {};
    for (const name of ["from", "where", "limit", "orderBy", "returning"]) step[name] = () => step;
    step["then"] = (resolve: (rows: unknown) => void) => resolve(mocks.rows());
    return step;
  };
  return {
    db: {
      select: query,
      insert: () => ({ values: (data: unknown) => (mocks.values(data), query()) }),
      update: () => ({ set: (data: unknown) => (mocks.set(data), query()) }),
      delete: () => (mocks.remove(), query()),
    },
  };
});
vi.mock("../assessments/assessments-common.js", () => ({
  loadAssessmentForManagement: mocks.load,
  loadAssessmentForViewing: mocks.view,
}));

import { SavePaperSchema } from "./physical-papers.schema.js";
import {
  createPaperService,
  deletePaperService,
  getPaperService,
  listPapersService,
  markPaperDownloadedService,
  updatePaperService,
} from "./physical-papers.service.js";

const user = { id: 2, role: "instructor" };
const paper = SavePaperSchema.parse({
  title: "Mid-term",
  language: "en",
  settings: { columns: 2, logo: "data:image/png;base64,AAAA" },
  questions: [{ questionText: "", questionType: "short_answer", marks: 2 }],
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.load.mockResolvedValue({ id: 1 });
  mocks.view.mockResolvedValue({ id: 1 });
});

describe("saved papers", () => {
  it("keep unfinished questions but never the logo", () => {
    expect(paper.settings).toEqual({ columns: 2 });
    expect(paper.questions).toHaveLength(1);
    expect(SavePaperSchema.safeParse({ ...paper, questions: [] }).success).toBe(false);
  });

  it("are closed to anyone who cannot manage the assessment", async () => {
    mocks.load.mockRejectedValue(new ForbiddenError());
    mocks.view.mockRejectedValue(new ForbiddenError());
    const attempts = [
      listPapersService(1, user),
      getPaperService(1, 5, user),
      createPaperService(1, paper, user),
      updatePaperService(1, 5, { ...paper, revision: 1 }, user),
      markPaperDownloadedService(1, 5, user),
      deletePaperService(1, 5, user),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.rows).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.values).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("can be read, but not changed, by someone who may only view the assessment", async () => {
    mocks.load.mockRejectedValue(new ForbiddenError());
    mocks.rows.mockReturnValue([{ id: 5 }]);
    await expect(listPapersService(1, user)).resolves.toEqual([{ id: 5 }]);
    await expect(getPaperService(1, 5, user)).resolves.toEqual({ id: 5 });
    await expect(deletePaperService(1, 5, user)).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("move to the next revision when saved", async () => {
    mocks.rows.mockReturnValueOnce([{ id: 5, revision: 4, downloadedAt: null }]);
    await updatePaperService(1, 5, { ...paper, revision: 3 }, user);
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ revision: 4, title: "Mid-term" }));
  });

  it("refuse a change made to an older copy", async () => {
    mocks.rows.mockReturnValueOnce([]).mockReturnValueOnce([{ id: 5 }]);
    await expect(updatePaperService(1, 5, { ...paper, revision: 1 }, user)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("report a paper that is gone", async () => {
    mocks.rows.mockReturnValue([]);
    await expect(updatePaperService(1, 5, { ...paper, revision: 1 }, user)).rejects.toMatchObject({ statusCode: 404 });
    await expect(getPaperService(1, 5, user)).rejects.toMatchObject({ statusCode: 404 });
    await expect(deletePaperService(1, 5, user)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("stop at 50 for one assessment", async () => {
    mocks.rows.mockReturnValueOnce([{ papers: 50 }]);
    await expect(createPaperService(1, paper, user)).rejects.toMatchObject({ statusCode: 422 });
    expect(mocks.values).not.toHaveBeenCalled();
  });
});
