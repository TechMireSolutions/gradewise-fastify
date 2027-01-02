CREATE TABLE "assessment_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"assessment_id" integer NOT NULL,
	"url" text NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"kind" text,
	"name" text,
	"progress" integer DEFAULT 0 NOT NULL,
	"failure" text,
	"minutes" integer,
	"read_count" integer DEFAULT 0 NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	"content" jsonb,
	"choices" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"text_hash" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assessment_sources" ADD CONSTRAINT "assessment_sources_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_sources_assessment_url_idx" ON "assessment_sources" USING btree ("assessment_id",md5("url"));--> statement-breakpoint
CREATE INDEX "assessment_sources_status_idx" ON "assessment_sources" USING btree ("status");