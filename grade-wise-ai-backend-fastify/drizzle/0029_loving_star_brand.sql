ALTER TYPE "public"."question_type" ADD VALUE 'long_answer';--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "long_answer_release" text DEFAULT 'at_once' NOT NULL;--> statement-breakpoint
ALTER TABLE "generated_questions" ADD COLUMN "word_limit" integer;--> statement-breakpoint
ALTER TABLE "student_answers" ADD COLUMN "needs_review" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "student_answers" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "student_answers" ADD COLUMN "reviewed_by" integer;--> statement-breakpoint
ALTER TABLE "student_answers" ADD CONSTRAINT "student_answers_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;