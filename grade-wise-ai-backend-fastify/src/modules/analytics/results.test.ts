import { describe, expect, it } from "vitest";
import { db } from "../../db/index.js";
import { AnalyticsQuerySchema } from "./analytics.schema.js";
import { averageOf, fromSource, inPeriod, latestResults, withFigures } from "./results.js";
import { isStudentAttempt } from "./shared.js";

const toSql = (condition: Parameters<typeof latestResults>[0]) => {
  const results = latestResults(condition);
  const { sql, params } = db.select({ average: averageOf(results) }).from(results).toSQL();
  return { sql: sql.replace(/\s+/g, " "), params };
};

describe("latestResults", () => {
  it("takes the newest completed attempt of each student in each assessment", () => {
    const { sql, params } = toSql(isStudentAttempt);
    expect(sql).toContain('distinct on ("assessment_attempts"."student_id", "assessment_attempts"."assessment_id")');
    expect(sql).toContain('"assessment_attempts"."completed_at" desc, "assessment_attempts"."id" desc');
    expect(params).toContain("completed");
  });

  it("adds up the marks of the attempt's own questions", () => {
    expect(toSql(undefined).sql).toContain('where "generated_questions"."attempt_id" = "assessment_attempts"."id"');
  });

  it("leaves results that are still being graded, or without marks to earn, out of the average", () => {
    expect(toSql(undefined).sql).toMatch(/case when not "result_is_grading" and "result_marks" > 0 then/);
  });
});

describe("the filters", () => {
  it("adds nothing for everything", () => {
    expect([fromSource("all"), inPeriod("all")]).toEqual([undefined, undefined]);
  });

  it("counts only a teacher's private work, never what they do for an institute", () => {
    const { sql, params } = toSql(fromSource("teacher-12"));
    expect(sql).toMatch(/"assessments"."institute_id" is null and "assessments"."instructor_id" = \$/);
    expect(params).toContain(12);
    expect(toSql(fromSource("institute-7")).params).toContain(7);
  });

  it.each(["", "teacher", "teacher-0", "institute-1 or 1=1", "institute--1"])("refuses the source %j", (source) => {
    expect(AnalyticsQuerySchema.safeParse({ source }).success).toBe(false);
  });

  it("shows everything unless asked otherwise", () => {
    expect(AnalyticsQuerySchema.parse({})).toEqual({ source: "all", period: "all" });
  });
});

describe("withFigures", () => {
  const figures = { completed: 2, studentCount: 1, grading: 0, average: 50, passRate: null };

  it("gives each row its own figures, and none to a row without results", () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: null }];
    expect(withFigures(rows, [{ key: 1, ...figures }, { key: null, ...figures, average: 70 }], ({ id }) => id)).toEqual([
      { id: 1, ...figures },
      { id: 2, completed: 0, studentCount: 0, grading: 0, average: null, passRate: null },
      { id: null, ...figures, average: 70 },
    ]);
  });
});
