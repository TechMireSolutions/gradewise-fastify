CREATE TABLE "marking_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer,
	"institute_id" integer,
	"name" text NOT NULL,
	"question_type" "question_type" NOT NULL,
	"positive_marks" numeric(5, 2) NOT NULL,
	"negative_marks" numeric(5, 2) NOT NULL,
	"marking" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "marking_sets_one_owner" CHECK (num_nonnulls("marking_sets"."owner_id", "marking_sets"."institute_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "institutes" ADD COLUMN "teachers_can_change_marking" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "question_blocks" ADD COLUMN "marking_set_id" integer;--> statement-breakpoint
ALTER TABLE "marking_sets" ADD CONSTRAINT "marking_sets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marking_sets" ADD CONSTRAINT "marking_sets_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "marking_sets_owner_name_idx" ON "marking_sets" USING btree ("owner_id","question_type","name");--> statement-breakpoint
CREATE UNIQUE INDEX "marking_sets_institute_name_idx" ON "marking_sets" USING btree ("institute_id","question_type","name");--> statement-breakpoint
ALTER TABLE "question_blocks" ADD CONSTRAINT "question_blocks_marking_set_id_marking_sets_id_fk" FOREIGN KEY ("marking_set_id") REFERENCES "public"."marking_sets"("id") ON DELETE set null ON UPDATE no action;