import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users, type NewUser, type User } from "../../db/schema.js";
import { hashPassword, normalizeEmail } from "../../utils/credentials.js";
import { AppError, ConflictError } from "../../utils/errors.js";

/** Listed one by one, so a new secret column can never leak by default. */
export const publicUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  verified: users.verified,
  provider: users.provider,
  uid: users.uid,
  resetTokenExpires: users.resetTokenExpires,
  createdBy: users.createdBy,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export type CleanUser = Pick<User, keyof typeof publicUserColumns>;

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);
  return user;
}

export async function findUserById(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user;
}

/** Creates an email-and-password account, refusing an address already in use. */
export async function createManualUser(
  input: { name: string; email: string; password: string } & Pick<
    NewUser,
    "role" | "verified" | "verificationToken" | "createdBy"
  >,
  emailTakenMessage = "USER_EXISTS"
): Promise<User> {
  if (await findUserByEmail(input.email)) throw new ConflictError(emailTakenMessage);

  const [created] = await db
    .insert(users)
    .values({
      ...input,
      name: input.name.trim(),
      email: normalizeEmail(input.email),
      password: await hashPassword(input.password),
      provider: "manual",
    })
    .returning();
  if (!created) throw new AppError("CREATE_FAILED", "Failed to create user", 500);
  return created;
}
