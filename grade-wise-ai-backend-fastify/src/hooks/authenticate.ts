import type { FastifyRequest, FastifyReply } from "fastify";
import { eq } from "drizzle-orm";
import { db, users } from "../db/index.js";
import { credentialFingerprint } from "../utils/remember-token.js";
import { issueSession } from "../utils/session.js";
import { ACCOUNT_STOPPED } from "../modules/auth/user-accounts.js";

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ success: false, message: "Unauthorized — invalid or missing token" });
  }

  const jwtUser = request.user as
    | { id?: number; email?: string | null; role?: string; cv?: string }
    | undefined;
  if (!jwtUser?.id || !jwtUser?.role) {
    return reply.code(401).send({ success: false, message: "Invalid token payload" });
  }

  const [dbUser] = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      verified: users.verified,
      password: users.password,
      uid: users.uid,
      stoppedAt: users.stoppedAt,
    })
    .from(users)
    .where(eq(users.id, jwtUser.id))
    .limit(1);

  if (!dbUser) {
    return reply.code(401).send({
      success: false,
      message: "Unauthorized — user session is no longer valid",
    });
  }

  if (dbUser.stoppedAt) {
    return reply.code(401).send({ success: false, message: ACCOUNT_STOPPED });
  }

  // The password changed since this session was opened. Sessions issued before
  // this check existed carry no fingerprint and simply expire within a day.
  if (jwtUser.cv !== undefined && jwtUser.cv !== credentialFingerprint(dbUser)) {
    return reply.code(401).send({
      success: false,
      message: "Your password was changed. Please sign in again.",
    });
  }

  if (!dbUser.verified) {
    return reply.code(401).send({
      success: false,
      message: "Unauthorized — email address is not verified",
    });
  }

  const effectiveRole = dbUser.role;

  request.user = {
    id: dbUser.id,
    email: dbUser.email,
    role: effectiveRole,
  };

  if (effectiveRole !== jwtUser.role || dbUser.email !== jwtUser.email) {
    if (request.server?.jwt) await issueSession(request.server.jwt, reply, dbUser);
  }
}
