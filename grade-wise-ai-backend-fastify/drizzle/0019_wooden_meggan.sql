CREATE TYPE "public"."institute_role" AS ENUM('owner', 'admin', 'teacher', 'student');--> statement-breakpoint
CREATE TABLE "class_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"user_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institute_ai_keys" (
	"institute_id" integer PRIMARY KEY NOT NULL,
	"encrypted_api_key" text NOT NULL,
	"model" text NOT NULL,
	"problem" text,
	"problem_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institute_classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"institute_id" integer NOT NULL,
	"name" text NOT NULL,
	"school_year" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institute_invitations" (
	"id" serial PRIMARY KEY NOT NULL,
	"institute_id" integer NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "institute_role" NOT NULL,
	"token_hash" text,
	"expires_at" timestamp,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institute_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"institute_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"role" "institute_role" NOT NULL,
	"roll_number" text,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	"left_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "institutes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"teacher_student_access" text DEFAULT 'institute' NOT NULL,
	"teachers_can_create" boolean DEFAULT true NOT NULL,
	"admin_assessment_access" text DEFAULT 'edit' NOT NULL,
	"allows_private_use" boolean DEFAULT false NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "institute_id" integer;--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "class_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "registered_institute_id" integer;--> statement-breakpoint
ALTER TABLE "class_members" ADD CONSTRAINT "class_members_class_id_institute_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."institute_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_members" ADD CONSTRAINT "class_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institute_ai_keys" ADD CONSTRAINT "institute_ai_keys_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institute_classes" ADD CONSTRAINT "institute_classes_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institute_invitations" ADD CONSTRAINT "institute_invitations_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institute_members" ADD CONSTRAINT "institute_members_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institute_members" ADD CONSTRAINT "institute_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institutes" ADD CONSTRAINT "institutes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "class_members_unique_idx" ON "class_members" USING btree ("class_id","user_id");--> statement-breakpoint
CREATE INDEX "class_members_user_idx" ON "class_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institute_classes_unique_idx" ON "institute_classes" USING btree ("institute_id","school_year","name");--> statement-breakpoint
CREATE UNIQUE INDEX "institute_invitations_unique_idx" ON "institute_invitations" USING btree ("institute_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX "institute_invitations_token_idx" ON "institute_invitations" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "institute_members_unique_idx" ON "institute_members" USING btree ("institute_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institute_members_roll_number_idx" ON "institute_members" USING btree ("institute_id","roll_number");--> statement-breakpoint
CREATE INDEX "institute_members_user_idx" ON "institute_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institutes_code_idx" ON "institutes" USING btree ("code");--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_class_id_institute_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."institute_classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_registered_institute_id_institutes_id_fk" FOREIGN KEY ("registered_institute_id") REFERENCES "public"."institutes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessments_institute_idx" ON "assessments" USING btree ("institute_id");--> statement-breakpoint
CREATE INDEX "enrollments_class_idx" ON "enrollments" USING btree ("class_id");