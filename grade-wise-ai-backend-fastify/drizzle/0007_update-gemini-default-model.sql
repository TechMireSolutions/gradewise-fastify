ALTER TABLE "user_ai_keys" ALTER COLUMN "model" SET DEFAULT 'gemini-3.5-flash-lite';
--> statement-breakpoint
UPDATE "user_ai_keys" SET "model" = 'gemini-3.5-flash-lite' WHERE "model" = 'gemini-2.5-flash';
--> statement-breakpoint
UPDATE "system_configs" SET "config_value" = 'gemini-3.5-flash-lite' WHERE "config_key" LIKE '%_GEMINI_MODEL' AND "config_value" IN ('gemini-2.5-flash', 'models/gemini-2.5-flash');
