import fp from "fastify-plugin";
import fastifyJwt from "@fastify/jwt";
import type { FastifyInstance } from "fastify";
import { AUTH_COOKIE_NAME } from "../utils/auth-cookie.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    /** cv: fingerprint of the credential the session was opened with. */
    payload: { id: number; email: string | null; role: string; cv?: string };
    user: { id: number; email: string | null; role: string };
  }
}

export default fp(async function jwtPlugin(app: FastifyInstance) {
  if (!process.env["JWT_SECRET"]) {
    throw new Error("JWT_SECRET environment variable is required");
  }

  await app.register(fastifyJwt, {
    secret: process.env["JWT_SECRET"],
    sign: {
      expiresIn: process.env["JWT_EXPIRES_IN"] ?? "24h",
    },
    cookie: {
      cookieName: AUTH_COOKIE_NAME,
      signed: false,
    },
  });
});
