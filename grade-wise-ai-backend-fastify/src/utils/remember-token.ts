import crypto from "crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { isProduction } from "../config/env.js";
import { getLimits } from "../modules/config/site-settings.js";

/**
 * "Remembered account" tokens for 1-click sign-in.
 *
 * The token lives only in an httpOnly cookie scoped to /api/auth, so page
 * scripts cannot read it. It is an HMAC over the user id, an expiry and a
 * fingerprint of the user's current credential, so changing the password
 * invalidates every remembered device for that account.
 */

const REMEMBER_COOKIE_PREFIX = "gradewise_remember_";
const DAY_SECONDS = 60 * 60 * 24;
const REMEMBER_COOKIE_PATH = "/api/auth";

export type CredentialSubject = { password: string | null; uid: string | null };
type RememberSubject = CredentialSubject & { id: number };

function getSecret(): string {
  const secret = process.env["JWT_SECRET"];
  if (!secret) throw new Error("JWT_SECRET environment variable is required");
  return secret;
}

/** Changes whenever the user's password (or linked Google account) changes. */
export function credentialFingerprint(user: CredentialSubject): string {
  return crypto
    .createHash("sha256")
    .update(user.password ?? user.uid ?? "")
    .digest("hex")
    .slice(0, 16);
}

function sign(userId: number, expiresAt: number, fingerprint: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`remember:${userId}.${expiresAt}.${fingerprint}`)
    .digest("base64url");
}

function rememberCookieName(userId: number): string {
  return `${REMEMBER_COOKIE_PREFIX}${userId}`;
}

export function createRememberToken(user: RememberSubject, days: number, now = Date.now()): string {
  const expiresAt = Math.floor(now / 1000) + days * DAY_SECONDS;
  return `${user.id}.${expiresAt}.${sign(user.id, expiresAt, credentialFingerprint(user))}`;
}

/** Returns the user id the token was issued for, or null when it is invalid or expired. */
export function readRememberTokenUserId(token: string, now = Date.now()): number | null {
  const [idPart, expPart, sig] = token.split(".");
  const userId = Number(idPart);
  const expiresAt = Number(expPart);
  if (!Number.isInteger(userId) || !Number.isInteger(expiresAt) || !sig) return null;
  if (expiresAt < Math.floor(now / 1000)) return null;
  return userId;
}

export function verifyRememberToken(token: string, user: RememberSubject, now = Date.now()): boolean {
  const userId = readRememberTokenUserId(token, now);
  if (userId === null || userId !== user.id) return false;
  const [, expPart, sig] = token.split(".");
  const expected = sign(user.id, Number(expPart), credentialFingerprint(user));
  const a = Buffer.from(sig ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function setRememberCookie(reply: FastifyReply, user: RememberSubject): Promise<void> {
  const { rememberDays } = await getLimits();
  reply.setCookie(rememberCookieName(user.id), createRememberToken(user, rememberDays), {
    path: REMEMBER_COOKIE_PATH,
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    maxAge: rememberDays * DAY_SECONDS,
  });
}

export function clearRememberCookie(reply: FastifyReply, userId: number): void {
  reply.clearCookie(rememberCookieName(userId), { path: REMEMBER_COOKIE_PATH });
}

export function getRememberCookie(request: FastifyRequest, userId: number): string | undefined {
  return request.cookies?.[rememberCookieName(userId)];
}
