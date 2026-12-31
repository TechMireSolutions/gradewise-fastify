-- New assessments enroll their owner. Do the same for the ones made before.
INSERT INTO "enrollments" ("assessment_id", "student_id")
SELECT "assessments"."id", "assessments"."instructor_id"
FROM "assessments"
INNER JOIN "users" ON "users"."id" = "assessments"."instructor_id"
WHERE "users"."role" <> 'student'
ON CONFLICT ("assessment_id", "student_id") DO NOTHING;
