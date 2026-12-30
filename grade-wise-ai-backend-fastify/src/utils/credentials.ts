import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Accounts are stored and looked up by this form of the address. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
