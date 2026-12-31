CREATE TABLE "prepared_exams" (
	"id" serial PRIMARY KEY NOT NULL,
	"assessment_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"fingerprint" text NOT NULL,
	"language" text NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "closes_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "opens_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "closes_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "ends_at_close" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "institutes" ADD COLUMN "ends_at_close" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "prepared_exams" ADD CONSTRAINT "prepared_exams_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_exams" ADD CONSTRAINT "prepared_exams_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "prepared_exams_assessment_student_idx" ON "prepared_exams" USING btree ("assessment_id","student_id");--> statement-breakpoint
CREATE INDEX "prepared_exams_student_idx" ON "prepared_exams" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "assessments_opens_at_idx" ON "assessments" USING btree ("opens_at");--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_closes_after_opening" CHECK ("assessments"."closes_at" > "assessments"."opens_at");