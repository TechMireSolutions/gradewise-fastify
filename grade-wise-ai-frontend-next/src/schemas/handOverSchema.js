import { z } from "zod";

const userId = z.string().min(1, "Choose who becomes the super admin");

/** Accounts that sign in with Google have no password to ask for. */
export const getHandOverSchema = (usesGoogle) =>
  usesGoogle ? z.object({ userId }) : z.object({ userId, password: z.string().min(1, "Enter your password") });
