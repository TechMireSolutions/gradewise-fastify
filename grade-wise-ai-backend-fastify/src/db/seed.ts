import "../lib/load-env.js";
import { db, users, systemConfigs } from "./index.js";
import { eq } from "drizzle-orm";
import {
  AI_DEFAULT_MODELS,
  buildConfigKey,
  PROVIDER_TYPES,
  type ProviderType,
  type PurposeType,
} from "../ai/constants.js";
import { hashPassword, normalizeEmail } from "../utils/credentials.js";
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

  const email = normalizeEmail(process.env["SUPER_ADMIN_EMAIL"] ?? "");
  const password = process.env["SUPER_ADMIN_PASSWORD"];
  if (!email || !password) {
    console.warn(
      "No super admin in the database. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD, then run `npm run db:seed` to create one."
    );
    return;
  }

  const hashedPassword = await hashPassword(password);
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
      set: { role: "super_admin", verified: true, stoppedAt: null, updatedAt: new Date() },
    });
  console.log("✓ Super admin created:", email);
}

async function seedSystemConfigs() {
  const pools: Array<[PurposeType, ProviderType]> = [
    ...PROVIDER_TYPES.map((provider): [PurposeType, ProviderType] => ["text", provider]),
    ["pdf", "gemini"],
  ];
  const defaults = pools.flatMap(([purpose, provider]) => {
    const keys = buildConfigKey(purpose, provider, "KEYS");
    const model = buildConfigKey(purpose, provider, "MODEL");
    return [
      { configKey: keys, configValue: process.env[keys] ?? null },
      { configKey: model, configValue: process.env[model] ?? AI_DEFAULT_MODELS[provider] },
    ];
  });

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
