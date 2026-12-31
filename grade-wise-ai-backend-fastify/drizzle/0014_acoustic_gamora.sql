ALTER TABLE "users" ADD COLUMN "temporary_password_expires" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "invite_sent_at" timestamp;