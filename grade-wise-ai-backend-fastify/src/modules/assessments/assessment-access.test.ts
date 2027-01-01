import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

const mocks = vi.hoisted(() => ({ select: vi.fn(), insertValues: vi.fn() }));
vi.mock("../../db/index.js", async () => ({
  ...(await import("../../db/schema.js")),
  db: {
    select: mocks.select,
    transaction: (work: (trx: unknown) => unknown) =>
      work({
        select: () => ({ from: () => ({ where: () => ({ for: async () => [{ id: 5 }] }) }) }),
        insert: () => ({ values: mocks.insertValues }),
      }),
  },
}));
vi.mock("./assessments-common.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./assessments-common.js")>()),
  loadAssessmentForManagement: async () => ({ id: 7, instituteId: null }),
}));

vi.mock("./passages.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./passages.service.js")>()),
  loadPassages: async () => [],
}));
import { assessmentsInScope } from "./assessments-common.js";
import { enrollStudentService } from "./assessments-enrollment.service.js";
import { getAssessmentService } from "./assessments.service.js";

/** Query result usable both directly and with .limit(). */
function rows(result: unknown[], onWhere?: (condition: SQL) => void) {
  return {
    from: () => ({
      where: (condition: SQL) => {
        onWhere?.(condition);
        return Object.assign(Promise.resolve(result), {
          limit: async () => result,
          orderBy: async () => result,
        });
      },
    }),
  };
}

const assessment = {
  id: 7,
  title: "Biology",
  prompt: "Ask about mitosis",
  externalLinks: ["https://example.com/source"],
  instructorId: 2,
  instituteId: null,
};

describe("getAssessmentService", () => {
  beforeEach(() => mocks.select.mockReset());

  it("hides the prompt and source links from students", async () => {
    mocks.select
      .mockReturnValueOnce(rows([assessment]))
      .mockReturnValueOnce(rows([{ id: 1 }]))
      .mockReturnValueOnce(rows([]))
      .mockReturnValueOnce(rows([{ count: 1 }]));
    const result = await getAssessmentService(7, 1, "student");
    expect(result).toMatchObject({ title: "Biology", prompt: null, external_links: [] });
  });

  it("shows what a block tells the AI to the instructor only", async () => {
    const secret = { instructions: "Ask about enzymes", difficulty: "hard", pageFrom: 3, pageTo: 9 };
    const block = { id: 1, questionType: "short_answer", questionCount: 2, ...secret };
    const load = async (userId: number, role: string) => {
      mocks.select.mockReturnValueOnce(rows([assessment]));
      if (role === "student") mocks.select.mockReturnValueOnce(rows([{ id: 1 }]));
      mocks.select.mockReturnValueOnce(rows([block])).mockReturnValueOnce(rows([{ count: 1 }]));
      return (await getAssessmentService(7, userId, role)).question_blocks[0];
    };
    expect(await load(2, "instructor")).toMatchObject({ instructions: "Ask about enzymes", difficulty: "hard", page_from: 3, page_to: 9 });
    const seen = await load(1, "student");
    expect(seen).toMatchObject({ question_count: 2 });
    for (const field of ["instructions", "difficulty", "page_from", "page_to"]) expect(seen).not.toHaveProperty(field);
  });

  it("still shows them to the instructor who owns the assessment", async () => {
    mocks.select
      .mockReturnValueOnce(rows([assessment]))
      .mockReturnValueOnce(rows([]))
      .mockReturnValueOnce(rows([{ count: 1 }]));
    const result = await getAssessmentService(7, 2, "instructor");
    expect(result).toMatchObject({
      prompt: "Ask about mitosis",
      external_links: ["https://example.com/source"],
    });
  });
});

describe("getAssessmentService for higher roles", () => {
  beforeEach(() => mocks.select.mockReset());

  it("refuses another instructor who is not enrolled", async () => {
    mocks.select.mockReturnValueOnce(rows([assessment])).mockReturnValueOnce(rows([]));
    await expect(getAssessmentService(7, 3, "instructor")).rejects.toMatchObject({ statusCode: 403 });
  });

  it("shows another instructor who is enrolled only what students see", async () => {
    mocks.select
      .mockReturnValueOnce(rows([assessment]))
      .mockReturnValueOnce(rows([{ id: 1 }]))
      .mockReturnValueOnce(rows([]))
      .mockReturnValueOnce(rows([{ count: 1 }]));
    expect(await getAssessmentService(7, 3, "instructor")).toMatchObject({ prompt: null, external_links: [] });
  });

  it.each(["admin", "super_admin"])("shows everything to: %s", async (role) => {
    mocks.select
      .mockReturnValueOnce(rows([assessment]))
      .mockReturnValueOnce(rows([]))
      .mockReturnValueOnce(rows([{ count: 0 }]));
    expect(await getAssessmentService(7, 3, role)).toMatchObject({ prompt: "Ask about mitosis" });
  });
});

describe("assessmentsInScope", () => {
  const mine = { sql: '"assessments"."instructor_id" = $1', params: [3] };

  it("limits every role to its own unless an admin asks for all", async () => {
    for (const role of ["instructor", "admin", "super_admin"]) {
      const condition = await assessmentsInScope({ scope: "mine" }, { id: 3, role });
      const { sql, params } = new PgDialect().sqlToQuery(condition!);
      expect({ sql, params }).toEqual(mine);
    }
    expect(await assessmentsInScope({ scope: "all" }, { id: 3, role: "admin" })).toBeUndefined();
    expect(await assessmentsInScope({ scope: "all" }, { id: 3, role: "super_admin" })).toBeUndefined();
  });

  it("refuses everyone's assessments to instructors and students", async () => {
    for (const role of ["instructor", "student"]) {
      await expect(assessmentsInScope({ scope: "all" }, { id: 3, role })).rejects.toThrow(/Only admins/);
    }
  });

  it("needs to know which institute", async () => {
    await expect(assessmentsInScope({ scope: "institute" }, { id: 3, role: "admin" })).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("enrollStudentService", () => {
  it("finds the student whatever capitals the instructor typed", async () => {
    let condition: SQL | undefined;
    mocks.select.mockReturnValueOnce(rows([{ id: 5 }], (c) => (condition = c)));
    mocks.insertValues.mockReturnValue({
      onConflictDoNothing: () => ({ returning: async () => [{ studentId: 5 }] }),
    });
    await enrollStudentService(7, " Ayesha@Example.COM ", 2, "instructor");
    expect(new PgDialect().sqlToQuery(condition!).params).toEqual(["ayesha@example.com", "student"]);
    expect(mocks.insertValues).toHaveBeenCalledWith([{ assessmentId: 7, studentId: 5 }]);
  });
});
