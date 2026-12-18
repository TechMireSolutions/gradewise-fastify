import type { FastifyRequest, FastifyReply } from "fastify";
import { eq } from "drizzle-orm";
import { db, users } from "../db/index.js";
import { setAuthCookie } from "../utils/auth-cookie.js";

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ success: false, message: "Unauthorized — invalid or missing token" });
  }

  const jwtUser = request.user as { id?: number; email?: string; role?: string } | undefined;
  if (!jwtUser?.id || !jwtUser?.role) {
    return reply.code(401).send({ success: false, message: "Invalid token payload" });
  }

  const [dbUser] = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      verified: users.verified,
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
    const refreshedToken = request.server?.jwt?.sign?.({
      id: dbUser.id,
      email: dbUser.email,
      role: effectiveRole,
    });
    if (refreshedToken) {
      setAuthCookie(reply, refreshedToken);
    }
  }
}
