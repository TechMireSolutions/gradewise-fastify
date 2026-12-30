import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { assessments, db, enrollments } from "../../db/index.js";
import { examLengthColumns } from "./student-analytics.service.js";

describe("examLengthColumns", () => {
  it("adds up the questions and the seconds of the assessment's own blocks", () => {
    const { sql } = db
      .select(examLengthColumns())
      .from(enrollments)
      .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
      .toSQL();

    expect(sql).toContain('sum("question_blocks"."question_count")');
    expect(sql).toContain('sum("question_blocks"."question_count" * "question_blocks"."duration_per_question")');
    expect(sql).toContain('"question_blocks"."assessment_id" = "assessments"."id"');
  });
});
