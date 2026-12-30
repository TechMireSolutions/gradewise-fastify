import "./lib/load-env.js";
import { APP_NAME, APP_VERSION } from "./constants/app.js";
import { buildApp } from "./app.js";
import { encryptStoredPlaintextKeys } from "./modules/config/config.service.js";
import { startRegradeSweep } from "./modules/student-assessments/student-regrade.service.js";

const PORT = Number(process.env["PORT"] ?? 5005);
const HOST = process.env["HOST"] ?? "127.0.0.1";
const NODE_ENV = process.env["NODE_ENV"] ?? "development";

// ─── Environment validation ───────────────────────────────────────────────────

function validateEnv() {
  const required = ["DATABASE_URL", "JWT_SECRET"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`[Boot] Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }

  if (NODE_ENV === "production" && !process.env["ENCRYPTION_KEY"]) {
    console.error("[Boot] FATAL: ENCRYPTION_KEY is required in production so AI keys are stored encrypted.");
    process.exit(1);
  }

  if (process.env["JWT_SECRET"] === "change_me_to_a_64_char_random_string_in_production" && NODE_ENV === "production") {
    console.error("[Boot] FATAL: JWT_SECRET is still the default value in production!");
    process.exit(1);
  }

  if (NODE_ENV === "production" && process.env["SKIP_CAPTCHA"] === "true") {
    console.warn(
      "[Boot] WARNING: SKIP_CAPTCHA=true in production — CAPTCHA protection is disabled."
    );
  }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

async function start() {
  validateEnv();

  const app = buildApp();

  try {
    const encrypted = await encryptStoredPlaintextKeys();
    if (encrypted > 0) console.log(`[Boot] Encrypted ${encrypted} AI key setting(s) that were stored in plain text.`);
  } catch (err) {
    console.error("[Boot] Could not encrypt stored AI keys:", err);
  }

  try {
    const address = await app.listen({ port: PORT, host: HOST });
    console.log(`\n  ${APP_NAME} v${APP_VERSION}`);
    console.log(`  Environment : ${NODE_ENV}`);
    console.log(`  Listening   : ${address}`);
    console.log(`  Health      : ${address}/api/health\n`);
    startRegradeSweep();
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

process.on("unhandledRejection", (reason) => {
  console.error("[UnhandledRejection]", reason);
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("[UncaughtException]", err);
  process.exit(1);
});

start();
