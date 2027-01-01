import type { FastifyReply } from "fastify";
import { isProduction } from "../config/env.js";

export const AUTH_COOKIE_NAME = "gradewise_token";

/** `maxAge`, in seconds, is how long the token itself is valid. */
export function setAuthCookie(reply: FastifyReply, token: string, maxAge: number): void {
  reply.setCookie(AUTH_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    maxAge,
  });
}

export function clearAuthCookie(reply: FastifyReply): void {
  reply.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
}
