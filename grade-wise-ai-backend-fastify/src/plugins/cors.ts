import fp from "fastify-plugin";
import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import { frontendOrigins, isProduction, LOCAL_FRONTEND_URL } from "../config/env.js";
import { PAGE_COVERAGE_WARNING_HEADER, UNPRINTABLE_TEXT_HEADER } from "../constants/headers.js";

export default fp(async function corsPlugin(app: FastifyInstance) {
  const origins = frontendOrigins();

  await app.register(cors, {
    origin: origins.length > 0 ? origins : isProduction() ? false : [LOCAL_FRONTEND_URL],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: [PAGE_COVERAGE_WARNING_HEADER, UNPRINTABLE_TEXT_HEADER],
    credentials: true,
    maxAge: 86400,
  });
});
