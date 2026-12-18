import "../lib/load-env.js";
import bcrypt from "bcryptjs";
import { db, users, systemConfigs } from "./index.js";
import { eq } from "drizzle-orm";
import { isEncryptionConfigured } from "../utils/crypto.js";
import { encryptKeyList } from "../modules/config/config.service.js";

/**
 * Creates the first super admin only when none exists yet. Credentials come
 * from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD (first-time setup only) and
 * are stored in the users table with a bcrypt hash. Nothing is hard-coded.
 */
async function seedSuperAdmin() {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "super_admin"))
    .limit(1);

  if (existing.length > 0) {
    console.log("Super admin already exists in the database — skipping.");
    return;
  }

  const email = process.env["SUPER_ADMIN_EMAIL"]?.toLowerCase().trim();
  const password = process.env["SUPER_ADMIN_PASSWORD"];
  if (!email || !password) {
    console.warn(
      "No super admin in the database. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD, then run `npm run db:seed` to create one."
    );
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  await db
    .insert(users)
    .values({
      name: "Super Admin",
      email,
      password: hashedPassword,
      role: "super_admin",
      verified: true,
      provider: "manual",
    })
    .onConflictDoUpdate({
      target: users.email,
      set: { role: "super_admin", verified: true, updatedAt: new Date() },
    });
  console.log("✓ Super admin created:", email);
}

async function seedSystemConfigs() {
  const defaults: Array<{ configKey: string; configValue: string | null }> = [
    { configKey: "TEXT_GEMINI_KEYS", configValue: process.env["TEXT_GEMINI_KEYS"] ?? null },
    { configKey: "TEXT_GEMINI_MODEL", configValue: process.env["TEXT_GEMINI_MODEL"] ?? "gemini-3.5-flash-lite" },
    { configKey: "PDF_GEMINI_KEYS", configValue: process.env["PDF_GEMINI_KEYS"] ?? null },
    { configKey: "PDF_GEMINI_MODEL", configValue: process.env["PDF_GEMINI_MODEL"] ?? "gemini-3.5-flash-lite" },
    { configKey: "TEXT_GROQ_KEYS", configValue: process.env["TEXT_GROQ_KEYS"] ?? null },
    { configKey: "TEXT_GROQ_MODEL", configValue: process.env["TEXT_GROQ_MODEL"] ?? "llama-3.3-70b-versatile" },
    { configKey: "TEXT_OPENAI_KEYS", configValue: process.env["TEXT_OPENAI_KEYS"] ?? null },
    { configKey: "TEXT_OPENAI_MODEL", configValue: process.env["TEXT_OPENAI_MODEL"] ?? "gpt-4o-mini" },
    { configKey: "TEXT_CLAUDE_KEYS", configValue: process.env["TEXT_CLAUDE_KEYS"] ?? null },
    { configKey: "TEXT_CLAUDE_MODEL", configValue: process.env["TEXT_CLAUDE_MODEL"] ?? "claude-sonnet-4-6" },
    { configKey: "TEXT_MISTRAL_KEYS", configValue: process.env["TEXT_MISTRAL_KEYS"] ?? null },
    { configKey: "TEXT_MISTRAL_MODEL", configValue: process.env["TEXT_MISTRAL_MODEL"] ?? "mistral-small-latest" },
    { configKey: "TEXT_DEEPSEEK_KEYS", configValue: process.env["TEXT_DEEPSEEK_KEYS"] ?? null },
    { configKey: "TEXT_DEEPSEEK_MODEL", configValue: process.env["TEXT_DEEPSEEK_MODEL"] ?? "deepseek-chat" },
  ];

  for (const config of defaults) {
    if (!config.configValue) continue;
    if (config.configKey.endsWith("_KEYS")) {
      if (!isEncryptionConfigured()) {
        console.warn(`Skipping ${config.configKey}: set ENCRYPTION_KEY so API keys are stored encrypted.`);
        continue;
      }
      config.configValue = encryptKeyList(config.configValue);
    }
    const existing = await db
      .select()
      .from(systemConfigs)
      .where(eq(systemConfigs.configKey, config.configKey))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(systemConfigs).values(config);
      console.log(`✓ Seeded config: ${config.configKey}`);
    }
  }
}

async function main() {
  console.log("Running database seed...");
  await seedSuperAdmin();
  await seedSystemConfigs();
  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
