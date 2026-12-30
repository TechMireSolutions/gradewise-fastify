import type { FastifyReply } from "fastify";
import { isProduction } from "../config/env.js";

export const AUTH_COOKIE_NAME = "gradewise_token";

const ONE_DAY_SECONDS = 60 * 60 * 24;

export function setAuthCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(AUTH_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    maxAge: ONE_DAY_SECONDS,
  });
}

export function clearAuthCookie(reply: FastifyReply): void {
  reply.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
}
