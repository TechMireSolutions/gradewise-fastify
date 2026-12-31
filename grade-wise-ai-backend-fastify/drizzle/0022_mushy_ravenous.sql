CREATE TABLE "exams" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"institute_id" integer,
	"owner_id" integer,
	"release_mode" text DEFAULT 'manual' NOT NULL,
	"released_at" timestamp with time zone,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exams_belong_to_someone" CHECK ("exams"."institute_id" is not null or "exams"."owner_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "exam_id" integer;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "exam_position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "pass_percent" integer;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "is_assigned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "is_ready" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exams_institute_idx" ON "exams" USING btree ("institute_id");--> statement-breakpoint
CREATE INDEX "exams_owner_idx" ON "exams" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessments_exam_idx" ON "assessments" USING btree ("exam_id");