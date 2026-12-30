ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_by" integer;--> statement-breakpoint
UPDATE "users" SET "created_by" = NULL WHERE "created_by" IS NOT NULL AND "created_by" NOT IN (SELECT "id" FROM "users");--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_created_by_fkey";--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_created_by_users_id_fk'
      AND conrelid = 'public.users'::regclass
  ) THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_created_by_idx" ON "users" USING btree ("created_by");