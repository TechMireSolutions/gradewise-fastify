-- Remove legacy resource text chunks whose resource row no longer exists.
DELETE FROM "resource_chunks"
WHERE "resource_id" NOT IN (SELECT "id" FROM "resources");
--> statement-breakpoint
-- Remove legacy resources that are not attached to any assessment.
DELETE FROM "resources"
WHERE NOT EXISTS (
  SELECT 1 FROM "assessment_resources"
  WHERE "assessment_resources"."resource_id" = "resources"."id"
);
