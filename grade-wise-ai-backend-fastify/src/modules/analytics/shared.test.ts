import { describe, it, expect, vi, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  completedAttemptPercentageAvgSql,
  getCompletedAttempt,
  getAttemptQuestionsWithAnswers,
} from "./shared.js";
import { assessmentAttempts, assessments, db } from "../../db/index.js";
import { NotFoundError } from "../../utils/errors.js";

describe("Analytics Shared Queries", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("getCompletedAttempt", () => {
    it("throws NotFoundError when no completed attempt exists", async () => {
      const mockQueryChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      };
      vi.spyOn(db, "select").mockReturnValue(mockQueryChain as never);

      await expect(getCompletedAttempt(10, 42)).rejects.toThrow(NotFoundError);
      await expect(getCompletedAttempt(10, 42)).rejects.toThrow("Completed attempt");
    });

    it("returns attempt record when completed attempt is found", async () => {
      const mockAttempt = {
        id: 99,
        assessmentId: 10,
        studentId: 42,
        status: "completed",
        score: "85.00",
        completedAt: new Date(),
      };

      const mockQueryChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([mockAttempt]),
      };
      vi.spyOn(db, "select").mockReturnValue(mockQueryChain as never);

      const result = await getCompletedAttempt(10, 42);
      expect(result).toEqual(mockAttempt);
    });
  });

  describe("getAttemptQuestionsWithAnswers", () => {
    it("returns questions joined with student answers", async () => {
      const mockQuestionsAnswers = [
        {
          questionId: 1,
          questionText: "What is 2+2?",
          questionType: "multiple_choice",
          correctAnswer: "4",
          options: ["2", "3", "4", "5"],
          studentAnswer: "4",
          isCorrect: true,
          score: "1.00",
        },
      ];

      const mockQueryChain = {
        from: vi.fn().mockReturnThis(),
        leftJoin: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockResolvedValue(mockQuestionsAnswers),
      };
      vi.spyOn(db, "select").mockReturnValue(mockQueryChain as never);

      const result = await getAttemptQuestionsWithAnswers(99);
      expect(result).toEqual(mockQuestionsAnswers);
    });
  });

  describe("completedAttemptPercentageAvgSql", () => {
    const query = () => db.select({ avg: completedAttemptPercentageAvgSql() }).from(assessmentAttempts);
    const ownQuestions = /where gq\.attempt_id = "?assessment_attempts"?\."?id"?\)/;

    it("adds up the marks of the attempt's own questions in a query without a join", () => {
      expect(query().toSQL().sql).toMatch(ownQuestions);
    });

    it("does the same in a query with a join", () => {
      const joined = query().innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id));
      expect(joined.toSQL().sql).toMatch(ownQuestions);
    });

    it("counts only completed attempts that have marks to earn", () => {
      const text = query().toSQL().sql.replace(/\s+/g, " ");
      expect(text).toMatch(/= 'completed' and \( select sum\(.*?\) > 0 then/);
      expect(text).not.toMatch(/coalesce|else/);
    });
  });
});
