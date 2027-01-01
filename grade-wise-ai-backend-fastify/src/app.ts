import Fastify from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";

// Plugins
import corsPlugin from "./plugins/cors.js";
import helmetPlugin from "./plugins/helmet.js";
import cookiePlugin from "./plugins/cookie.js";
import jwtPlugin from "./plugins/jwt.js";
import rateLimitPlugin from "./plugins/rate-limit.js";
import { getHealthStatus } from "./health.js";
import { isProduction } from "./config/env.js";
import { APP_NAME, APP_VERSION } from "./constants/app.js";
import { errorHandler } from "./hooks/error-handler.js";

// Modules
import authModule from "./modules/auth/index.js";
import assessmentsModule from "./modules/assessments/index.js";
import assessmentDraftsModule from "./modules/assessment-drafts/index.js";
import assessmentTemplatesModule from "./modules/assessment-templates/index.js";
import markingSetsModule from "./modules/marking-sets/index.js";
import physicalPapersModule from "./modules/physical-papers/index.js";
import configModule, { publicSettingsModule } from "./modules/config/index.js";
import studentAssessmentsModule from "./modules/student-assessments/index.js";
import instructorAnalyticsModule from "./modules/instructor-analytics/index.js";
import studentAnalyticsModule from "./modules/student-analytics/index.js";
import adminModule from "./modules/admin/index.js";
import studentImportModule from "./modules/student-import/index.js";
import examsModule from "./modules/exams/index.js";
import institutesModule from "./modules/institutes/index.js";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: isProduction() ? "warn" : "info",
      transport:
        !isProduction()
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
    // Only the reverse proxy on this server may report client IPs. Trusting
    // everyone lets a forged X-Forwarded-For header bypass rate limits.
    trustProxy: process.env["TRUSTED_PROXIES"] || "loopback",
    bodyLimit: 2 * 1024 * 1024,
  });

  // Zod type provider
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler(errorHandler);

  // Not found handler
  app.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({ success: false, message: "Route not found" });
  });

  // Register plugins (order matters: helmet → cors → cookie → rate-limit → jwt)
  app.register(helmetPlugin);
  app.register(corsPlugin);
  app.register(cookiePlugin);
  app.register(rateLimitPlugin);
  app.register(jwtPlugin);

  // Health checks
  app.get("/", async () => ({
    name: APP_NAME,
    version: APP_VERSION,
    status: "live",
  }));

  app.get("/api/health", async (_request, reply) => {
    const health = await getHealthStatus();
    const statusCode = health.status === "ok" ? 200 : 503;
    return reply.code(statusCode).send(health);
  });

  // API routes
  app.register(authModule, { prefix: "/api/auth" });
  app.register(assessmentsModule, { prefix: "/api/assessments" });
  app.register(physicalPapersModule, { prefix: "/api/assessments/:id/papers" });
  app.register(assessmentTemplatesModule, { prefix: "/api/assessment-templates" });
  app.register(markingSetsModule, { prefix: "/api" });
  app.register(assessmentDraftsModule, { prefix: "/api/assessment-drafts" });
  app.register(configModule, { prefix: "/api/config" });
  app.register(publicSettingsModule, { prefix: "/api/public-settings" });
  app.register(studentAssessmentsModule, { prefix: "/api/taking" });
  app.register(instructorAnalyticsModule, { prefix: "/api/instructor-analytics" });
  app.register(studentAnalyticsModule, { prefix: "/api/student-analytics" });
  app.register(adminModule, { prefix: "/api/admin" });
  app.register(studentImportModule, { prefix: "/api/students" });
  app.register(examsModule, { prefix: "/api/exams" });
  app.register(institutesModule, { prefix: "/api/institutes" });

  return app;
}
