import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** No 0/O, 1/l/I or similar pairs: people copy these passwords from paper. */
const READABLE_CHARACTERS = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const TEMPORARY_PASSWORD_GROUPS = 3;
const TEMPORARY_PASSWORD_GROUP_LENGTH = 4;

/** A random password that is easy to read and type, such as "Kf7m-Qp3x-9Tnd". */
export function generateTemporaryPassword(): string {
  const group = () =>
    Array.from(
      { length: TEMPORARY_PASSWORD_GROUP_LENGTH },
      () => READABLE_CHARACTERS[randomInt(READABLE_CHARACTERS.length)]
    ).join("");
  return Array.from({ length: TEMPORARY_PASSWORD_GROUPS }, group).join("-");
}

/**
 * Only for generateTemporaryPassword(). Slow hashing protects passwords people
 * think up; these have about 68 random bits, so fewer rounds are just as safe,
 * and hashing a whole class does not hold up the server.
 */
const TEMPORARY_PASSWORD_ROUNDS = 5;

export function hashTemporaryPassword(password: string): Promise<string> {
  return bcrypt.hash(password, TEMPORARY_PASSWORD_ROUNDS);
}

/** Accounts are stored and looked up by this form of the address. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The one form of what people type to sign in: an email address, or a sign-in name such as "CITY-1042". */
export function normalizeSignInName(value: string): string {
  return value.includes("@") ? normalizeEmail(value) : value.trim().toUpperCase();
}
