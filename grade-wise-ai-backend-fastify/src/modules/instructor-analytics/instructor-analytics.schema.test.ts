import { describe, it, expect } from "vitest";
import {
  AssessmentIdParamsSchema,
  AssessmentStudentParamsSchema,
} from "./instructor-analytics.schema.js";

describe("Analytics Modules Schemas", () => {
  describe("Instructor Analytics Schemas", () => {
    it("validates AssessmentIdParamsSchema and AssessmentStudentParamsSchema route params", () => {
      const singleParam = AssessmentIdParamsSchema.safeParse({ id: "10" });
      expect(singleParam.success).toBe(true);
      if (singleParam.success) {
        expect(singleParam.data.id).toBe(10);
      }

      const dualParams = AssessmentStudentParamsSchema.safeParse({ id: "10", studentId: "42" });
      expect(dualParams.success).toBe(true);
      if (dualParams.success) {
        expect(dualParams.data.id).toBe(10);
        expect(dualParams.data.studentId).toBe(42);
      }
    });
  });
});
