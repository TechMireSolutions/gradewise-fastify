import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAdmin, requireSignIn, requireSuperAdmin } from "../../hooks/guards.js";
import { issueSession } from "../../utils/session.js";
import { perUserRateLimit } from "../../plugins/rate-limit.js";
import {
  getAllConfigs,
  getAiKeysSummary,
  addAiKeys,
  setProviderModel,
  deleteAiKey,
  testAiKey,
  testStoredAiKey,
  bulkUpdateConfigs,
  getProviderModels,
} from "./config.service.js";
import {
  BulkUpdateConfigsSchema,
  AddAiKeysSchema,
  SetProviderModelSchema,
  DeleteAiKeySchema,
  TestAiKeySchema,
  TestInlineAiKeySchema,
  FetchProviderModelsSchema,
  ByokPolicySchema,
  EmailAccountSchema,
  NumbersSchemas,
  ContactSchema,
  RecaptchaSchema,
  GoogleSchema,
  SettingGroupSchema,
} from "./config.schema.js";
import { getByokPolicy, setByokPolicy } from "./byok.service.js";
import { getSiteSettings, resetSettings, saveContact, saveGoogle, saveNumbers, saveRecaptcha } from "./site-settings.service.js";
import { getPublicSettings } from "./site-settings.js";
import { getEmailSettings, removeEmailAccount, saveEmailAccount, sendTestEmailTo } from "./email-settings.service.js";

export default async function configModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/config
  f.get("/", { preHandler: requireAdmin() }, async (_req, reply) => {
    const data = await getAllConfigs();
    return reply.send({ success: true, data });
  });

  // POST /api/config/bulk-update
  f.post("/bulk-update", {
    preHandler: requireAdmin(),
    schema: {
      body: BulkUpdateConfigsSchema,
    },
  }, async (request, reply) => {
    await bulkUpdateConfigs(request.body.configs, request.user.id);
    return reply.send({ success: true, message: "Configuration updated." });
  });

  // GET /api/config/ai-summary
  f.get("/ai-summary", { preHandler: requireAdmin() }, async (_req, reply) => {
    const data = await getAiKeysSummary();
    return reply.send({ success: true, data });
  });

  // POST /api/config/ai-keys/add
  f.post("/ai-keys/add", {
    preHandler: requireAdmin(),
    schema: {
      body: AddAiKeysSchema,
    },
  }, async (request, reply) => {
    const { added } = await addAiKeys(request.body.provider, request.body.purpose, request.body.keys, request.user.id);
    if (request.body.model) {
      await setProviderModel(request.body.provider, request.body.purpose, request.body.model, request.user.id);
    }
    return reply.send({ success: true, message: `Keys added for ${request.body.provider} (${request.body.purpose}).`, added });
  });

  // POST /api/config/ai-keys/model
  f.post("/ai-keys/model", {
    preHandler: requireAdmin(),
    schema: {
      body: SetProviderModelSchema,
    },
  }, async (request, reply) => {
    await setProviderModel(request.body.provider, request.body.purpose, request.body.model, request.user.id);
    return reply.send({ success: true, message: "Model updated." });
  });

  // POST /api/config/ai-keys/delete
  f.post("/ai-keys/delete", {
    preHandler: requireAdmin(),
    schema: {
      body: DeleteAiKeySchema,
    },
  }, async (request, reply) => {
    await deleteAiKey(request.body.provider, request.body.purpose, request.body.keyIndex, request.user.id);
    return reply.send({ success: true, message: "Key removed." });
  });

  // POST /api/config/ai-keys/test  (tests a stored key by index)
  f.post("/ai-keys/test", {
    preHandler: requireAdmin(),
    schema: {
      body: TestAiKeySchema,
    },
  }, async (request, reply) => {
    const { provider, purpose, keyIndex } = request.body;
    const result = await testStoredAiKey(provider, purpose, keyIndex);
    return reply.send({
      success: result.success,
      message: result.error,
      latencyMs: result.latencyMs,
      modelUsed: result.model,
    });
  });

  // POST /api/config/ai-keys/test-inline  (tests a user-provided key without saving)
  f.post("/ai-keys/test-inline", {
    preHandler: requireAdmin(),
    schema: {
      body: TestInlineAiKeySchema,
    },
  }, async (request, reply) => {
    const result = await testAiKey(request.body.provider, request.body.apiKey, request.body.model);
    return reply.send({
      success: result.success,
      message: result.error,
      latencyMs: result.latencyMs,
      modelUsed: result.model,
    });
  });

  // POST /api/config/ai-keys/fetch-models (fetches live models from provider API with key)
  f.post("/ai-keys/fetch-models", {
    preHandler: requireAdmin(),
    schema: {
      body: FetchProviderModelsSchema,
    },
  }, async (request, reply) => {
    const result = await getProviderModels(request.body.provider, {
      apiKey: request.body.apiKey,
      purpose: request.body.purpose,
      keyIndex: request.body.keyIndex,
    });
    return reply.send({
      success: result.success,
      provider: request.body.provider,
      models: result.models,
      message: result.error,
    });
  });

  // GET /api/config/byok-policy — any authenticated user reads the active policy.
  f.get("/byok-policy", {
    preHandler: requireSignIn(),
  }, async (_request, reply) => {
    const data = await getByokPolicy();
    return reply.send({ success: true, data });
  });

  // PUT /api/config/byok-policy — admins control the BYOK modes of instructors and students.
  f.put("/byok-policy", {
    preHandler: requireAdmin(),
    schema: {
      body: ByokPolicySchema,
    },
  }, async (request, reply) => {
    const data = await setByokPolicy(request.body, request.user.id);
    return reply.send({ success: true, message: "BYOK policy updated.", data });
  });

  // The Settings page. It can lock people out or redirect their sign-in, so it is the super admin's.
  f.get("/settings", { preHandler: requireSuperAdmin() }, async (_request, reply) => {
    return reply.send({ success: true, data: await getSiteSettings() });
  });

  f.put("/settings/limits", { preHandler: requireSuperAdmin(), schema: { body: NumbersSchemas.limits } }, async (request, reply) => {
    await saveNumbers("limits", request.body, request.user.id);
    return reply.send({ success: true, message: "Limits saved.", data: await getSiteSettings() });
  });

  f.put("/settings/protection", { preHandler: requireSuperAdmin(), schema: { body: NumbersSchemas.protection } }, async (request, reply) => {
    await saveNumbers("protection", request.body, request.user.id);
    return reply.send({ success: true, message: "Sign-in protection saved.", data: await getSiteSettings() });
  });

  f.put("/settings/exams", { preHandler: requireSuperAdmin(), schema: { body: NumbersSchemas.exams } }, async (request, reply) => {
    await saveNumbers("exams", request.body, request.user.id);
    return reply.send({ success: true, message: "Exam settings saved.", data: await getSiteSettings() });
  });

  f.put("/settings/contact", { preHandler: requireSuperAdmin(), schema: { body: ContactSchema } }, async (request, reply) => {
    await saveContact(request.body, request.user.id);
    return reply.send({ success: true, message: "Contact details saved.", data: await getSiteSettings() });
  });

  f.put("/settings/recaptcha", {
    preHandler: requireSuperAdmin(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { body: RecaptchaSchema },
  }, async (request, reply) => {
    await saveRecaptcha(request.body, request.user.id);
    return reply.send({ success: true, message: "reCAPTCHA keys saved.", data: await getSiteSettings() });
  });

  f.put("/settings/google", {
    preHandler: requireSuperAdmin(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { body: GoogleSchema },
  }, async (request, reply) => {
    const user = await saveGoogle(request.body, request.user.id);
    await issueSession(app.jwt, reply, user);
    return reply.send({ success: true, message: "Google sign-in saved.", data: await getSiteSettings() });
  });

  f.delete("/settings/:group", { preHandler: requireSuperAdmin(), schema: { params: SettingGroupSchema } }, async (request, reply) => {
    await resetSettings(request.params.group, request.user.id);
    return reply.send({ success: true, message: "The default is used again.", data: await getSiteSettings() });
  });

  // The mail account. Whoever owns it can read every password reset link, the super admin's own
  // included, so admins neither see nor change it.
  f.get("/email", { preHandler: requireSuperAdmin() }, async (_request, reply) => {
    return reply.send({ success: true, data: await getEmailSettings() });
  });

  f.put("/email", {
    preHandler: requireSuperAdmin(),
    config: { rateLimit: perUserRateLimit(10) },
    schema: { body: EmailAccountSchema },
  }, async (request, reply) => {
    const data = await saveEmailAccount(request.body, request.user.id);
    return reply.send({ success: true, message: "Email account saved.", data });
  });

  f.delete("/email", { preHandler: requireSuperAdmin() }, async (request, reply) => {
    const data = await removeEmailAccount(request.user.id);
    return reply.send({ success: true, message: "Email account removed.", data });
  });

  f.post("/email/test", {
    preHandler: requireSuperAdmin(),
    config: { rateLimit: perUserRateLimit(5) },
  }, async (request, reply) => {
    await sendTestEmailTo(request.user.email);
    return reply.send({ success: true, message: `Test email sent to ${request.user.email}.` });
  });
}

/** What the web app needs before anyone signs in. */
export async function publicSettingsModule(app: FastifyInstance) {
  app.get("/", async (_request, reply) => {
    return reply.header("cache-control", "no-store").send({ success: true, data: await getPublicSettings() });
  });
}
