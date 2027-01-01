CREATE TABLE "generated_passages" (
	"attempt_id" integer NOT NULL,
	"position" integer NOT NULL,
	"title" text,
	"text" text NOT NULL,
	CONSTRAINT "generated_passages_attempt_id_position_pk" PRIMARY KEY("attempt_id","position")
);
--> statement-breakpoint
CREATE TABLE "passages" (
	"assessment_id" integer NOT NULL,
	"position" integer NOT NULL,
	"source" text NOT NULL,
	"title" text,
	"text" text,
	"instructions" text,
	"page_from" integer,
	"page_to" integer,
	"length" integer,
	CONSTRAINT "passages_assessment_id_position_pk" PRIMARY KEY("assessment_id","position")
);
--> statement-breakpoint
ALTER TABLE "generated_questions" ADD COLUMN "passage" integer;--> statement-breakpoint
ALTER TABLE "physical_papers" ADD COLUMN "passages" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "prepared_exams" ADD COLUMN "passages" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "question_blocks" ADD COLUMN "passage" integer;--> statement-breakpoint
ALTER TABLE "generated_passages" ADD CONSTRAINT "generated_passages_attempt_id_assessment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_questions" ADD CONSTRAINT "generated_questions_passage_fk" FOREIGN KEY ("attempt_id","passage") REFERENCES "public"."generated_passages"("attempt_id","position") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_blocks" ADD CONSTRAINT "question_blocks_passage_fk" FOREIGN KEY ("assessment_id","passage") REFERENCES "public"."passages"("assessment_id","position") ON DELETE cascade ON UPDATE no action;