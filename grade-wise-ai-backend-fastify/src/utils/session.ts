import type { FastifyInstance, FastifyReply } from "fastify";
import { setAuthCookie } from "./auth-cookie.js";
import { credentialFingerprint, type CredentialSubject } from "./remember-token.js";

type SessionUser = CredentialSubject & { id: number; email: string | null; role: string };

/**
 * Signs the user in on this browser. The token carries a fingerprint of the
 * current credential, so changing the password ends every open session.
 */
export function issueSession(
  jwt: Pick<FastifyInstance["jwt"], "sign">,
  reply: FastifyReply,
  user: SessionUser
): void {
  const token = jwt.sign({
    id: user.id,
    email: user.email,
    role: user.role,
    cv: credentialFingerprint(user),
  });
  setAuthCookie(reply, token);
}
