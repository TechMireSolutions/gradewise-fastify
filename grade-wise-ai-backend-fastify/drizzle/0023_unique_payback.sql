CREATE TABLE "activity_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"actor_id" integer,
	"actor_name" text NOT NULL,
	"target_id" integer,
	"target_name" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_or_student";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "stopped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "erased_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_target_id_users_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_log_actor_idx" ON "activity_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "activity_log_target_idx" ON "activity_log" USING btree ("target_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_one_super_admin_idx" ON "users" USING btree ("role") WHERE "users"."role" = 'super_admin';--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_erased_are_stopped" CHECK ("users"."erased_at" is null or "users"."stopped_at" is not null);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_or_student" CHECK ("users"."email" is not null or "users"."role" = 'student' or "users"."erased_at" is not null);