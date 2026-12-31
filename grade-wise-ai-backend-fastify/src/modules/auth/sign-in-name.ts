/**
 * Signing in without email. Students an institute registered without an address use its code and
 * their roll number, such as "CITY-1042".
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { instituteMembers, institutes, users, type User } from "../../db/schema.js";
import { normalizeSignInName } from "../../utils/credentials.js";
import { InstituteCodeSchema, RollNumberSchema } from "../institutes/institutes.schema.js";
import { findUserByEmail } from "./user-accounts.js";

export const buildSignInName = (code: string, rollNumber: string): string => `${code}-${rollNumber}`;

/** The code holds no hyphen, so the first one ends it. The roll number may hold more. */
export function parseSignInName(value: string): { code: string; rollNumber: string } | null {
  const hyphen = value.indexOf("-");
  const code = InstituteCodeSchema.safeParse(value.slice(0, Math.max(0, hyphen)));
  const rollNumber = RollNumberSchema.safeParse(value.slice(hyphen + 1));
  return code.success && rollNumber.success ? { code: code.data, rollNumber: rollNumber.data } : null;
}

/**
 * The account behind an email address or a sign-in name. A sign-in name never opens an account that
 * has an email address: its owner signs in with that. Someone who left the institute can still sign
 * in to see their results, until their roll number is given to someone else.
 */
export async function findUserBySignInName(value: string): Promise<User | undefined> {
  const name = normalizeSignInName(value);
  if (name.includes("@")) return findUserByEmail(name);
  const parsed = parseSignInName(name);
  if (!parsed) return undefined;
  const [row] = await db
    .select({ user: users })
    .from(institutes)
    .innerJoin(instituteMembers, eq(instituteMembers.instituteId, institutes.id))
    .innerJoin(users, eq(users.id, instituteMembers.userId))
    .where(
      and(
        eq(institutes.code, parsed.code),
        eq(instituteMembers.rollNumber, parsed.rollNumber),
        eq(users.registeredInstituteId, institutes.id),
        isNull(users.email)
      )
    )
    .limit(1);
  return row?.user;
}

/**
 * What a person signs in with, for queries on `users`: their email address or sign-in name. Null for
 * someone without email whose roll number now belongs to someone else. Table names are written out,
 * because Drizzle leaves them out in a query on one table.
 */
export const signInNameColumn = sql<string | null>`coalesce("users"."email", (
  select institute.code || '-' || member.roll_number
  from institute_members as member
  inner join institutes as institute on institute.id = member.institute_id
  where member.user_id = "users"."id" and member.institute_id = "users"."registered_institute_id"
))`;

export async function getSignInName(user: Pick<User, "id" | "email">): Promise<string | null> {
  if (user.email) return user.email;
  const [row] = await db.select({ signInName: signInNameColumn }).from(users).where(eq(users.id, user.id)).limit(1);
  return row?.signInName ?? null;
}
