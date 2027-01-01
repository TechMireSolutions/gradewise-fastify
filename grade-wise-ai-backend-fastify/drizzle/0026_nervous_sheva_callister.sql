CREATE TABLE "mark_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"answer_id" integer NOT NULL,
	"changed_by" integer,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"score" numeric(5, 2) NOT NULL,
	"reason" text,
	"previous_score" numeric(5, 2),
	"previous_is_correct" boolean,
	"previous_breakdown" jsonb
);
--> statement-breakpoint
ALTER TABLE "institutes" ADD COLUMN "teachers_can_change_marks" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "mark_changes" ADD CONSTRAINT "mark_changes_answer_id_student_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."student_answers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mark_changes" ADD CONSTRAINT "mark_changes_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mark_changes_answer_idx" ON "mark_changes" USING btree ("answer_id");