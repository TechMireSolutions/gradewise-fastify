import { getProtection } from "../config/site-settings.js";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor, requireSignIn } from "../../hooks/guards.js";
import { perAccountLimit, perIpRateLimit } from "../../plugins/rate-limit.js";
import { VerifyTokenParamSchema } from "../../schemas/common.js";
import { verifyCaptcha } from "../../utils/captcha.js";
import { AUTH_COOKIE_NAME, clearAuthCookie } from "../../utils/auth-cookie.js";
import { issueSession } from "../../utils/session.js";
import {
  clearRememberCookie,
  getRememberCookie,
  setRememberCookie,
} from "../../utils/remember-token.js";
import type { User } from "../../db/schema.js";
import { getSignInName } from "./sign-in-name.js";
import { findUserById } from "./user-accounts.js";
import {
  SignupSchema,
  LoginSchema,
  GoogleAuthSchema,
  RememberedLoginSchema,
  RegisterStudentSchema,
  ForgotPasswordSchema,
  ResendVerificationSchema,
  ChangePasswordSchema,
} from "./auth.schema.js";
import { registerGeminiKeyRoutes } from "../config/gemini-key-routes.js";
import {
  signupService,
  loginService,
  googleAuthService,
  rememberedLoginService,
  registerStudentService,
  getRegisteredStudentsService,
  verifyEmailService,
  resendVerificationService,
  forgotPasswordService,
  changePasswordService,
} from "./auth.service.js";

/** `email` is null for students without one. `signInName` is what the person signs in with. */
async function toUserSummary(user: Pick<User, "id" | "name" | "email" | "role">) {
  return { id: user.id, name: user.name, email: user.email, signInName: await getSignInName(user), role: user.role };
}

/** `userRole` and `routeRole` repeat `role` for the web app. */
async function toSignedInUser(user: User) {
  return {
    ...(await toUserSummary(user)),
    userRole: user.role,
    routeRole: user.role,
    verified: user.verified,
    provider: user.provider,
  };
}

export default async function authModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.post("/signup", {
    config: { rateLimit: perIpRateLimit(async () => (await getProtection()).signUpsPerAddress) },
    schema: { body: SignupSchema },
  }, async (request, reply) => {
    await verifyCaptcha(request.body.captchaToken);
    const { user, emailSent } = await signupService(request.body);
    const sessionIssued = user.verified;
    if (sessionIssued) {
      await issueSession(app.jwt, reply, user);
    }
    return reply.code(201).send({
      success: true,
      message: sessionIssued
        ? "Account created successfully."
        : emailSent
          ? "Account created. Check your email to verify your address before signing in."
          : "Account created, but the verification email could not be sent. Please contact support.",
      emailVerificationRequired: !sessionIssued,
      user: sessionIssued
        ? { ...(await toUserSummary(user)), verified: user.verified }
        : undefined,
    });
  });

  f.post("/login", {
    // A whole class signs in from one school address, so the strict limit counts
    // tries for one account and the address itself gets a wider one.
    config: { rateLimit: perIpRateLimit(async () => (await getProtection()).signInsPerAddress) },
    schema: { body: LoginSchema },
    preHandler: perAccountLimit(app, async () => (await getProtection()).triesPerAccount),
  }, async (request, reply) => {
    await verifyCaptcha(request.body.captchaToken);
    const result = await loginService(request.body);
    if ("resetId" in result) {
      return reply.header("cache-control", "no-store").send({
        success: true,
        message: "Choose your own password to finish setting up your account.",
        passwordSetupRequired: true,
        resetId: result.resetId,
      });
    }
    const { user } = result;
    await issueSession(app.jwt, reply, user);
    await setRememberCookie(reply, user);
    return reply.send({
      success: true,
      message: "Login successful",
      user: await toSignedInUser(user),
    });
  });

  f.post("/google-auth", {
    config: { rateLimit: perIpRateLimit(async () => (await getProtection()).quickSignInsPerAddress) },
    schema: { body: GoogleAuthSchema },
  }, async (request, reply) => {
    const user = await googleAuthService(request.body);
    await issueSession(app.jwt, reply, user);
    await setRememberCookie(reply, user);
    return reply.send({
      success: true,
      message: "Google authentication successful",
      user: { ...(await toUserSummary(user)), verified: user.verified },
    });
  });

  f.post("/remembered-login", {
    config: { rateLimit: perIpRateLimit(async () => (await getProtection()).quickSignInsPerAddress) },
    schema: { body: RememberedLoginSchema },
  }, async (request, reply) => {
    const { userId } = request.body;
    try {
      const user = await rememberedLoginService(userId, getRememberCookie(request, userId));
      await issueSession(app.jwt, reply, user);

      return reply.send({
        success: true,
        message: "Remembered account sign-in successful",
        user: await toSignedInUser(user),
      });
    } catch (err) {
      clearRememberCookie(reply, userId);
      throw err;
    }
  });

  f.post("/forget-account", {
    config: { rateLimit: perIpRateLimit(20) },
    schema: { body: RememberedLoginSchema },
  }, async (request, reply) => {
    clearRememberCookie(reply, request.body.userId);
    return reply.send({ success: true, message: "Account removed from this browser." });
  });

  f.post("/logout", async (request, reply) => {
    // Signing out must also end 1-click sign-in, or the next person on a shared
    // computer could reopen the account. Decoding without verifying is enough:
    // this only ever clears cookies in the caller's own browser.
    try {
      const session = app.jwt.decode<{ id: number }>(request.cookies[AUTH_COOKIE_NAME] ?? "");
      if (session && Number.isInteger(session.id)) clearRememberCookie(reply, session.id);
    } catch {
      // A missing or corrupted token must never block signing out.
    }
    clearAuthCookie(reply);
    return reply.send({ success: true, message: "Logged out successfully." });
  });

  f.get("/me", {
    preHandler: requireSignIn(),
  }, async (request, reply) => {
    const user = await findUserById(request.user.id);
    if (!user) {
      return reply.code(404).send({ success: false, message: "User not found" });
    }
    return reply.send({
      success: true,
      user: { ...(await toUserSummary(user)), verified: user.verified, provider: user.provider },
    });
  });

  f.get("/verify/:token", {
    config: { rateLimit: perIpRateLimit(20) },
    schema: { params: VerifyTokenParamSchema },
  }, async (request, reply) => {
    const result = await verifyEmailService(request.params.token);
    return reply.send({ success: true, ...result });
  });

  f.post("/resend-verification", {
    config: { rateLimit: perIpRateLimit(5) },
    schema: { body: ResendVerificationSchema },
  }, async (request, reply) => {
    // Not awaited: the time spent sending would reveal that the account exists.
    resendVerificationService(request.body.email).catch((err: unknown) => {
      request.log.error({ err }, "Could not resend the verification email");
    });
    return reply.send({
      success: true,
      message: "If that email is waiting to be verified, a new link was sent.",
    });
  });

  f.post("/forgot-password", {
    config: { rateLimit: perIpRateLimit(5) },
    schema: { body: ForgotPasswordSchema },
  }, async (request, reply) => {
    await forgotPasswordService(request.body.email).catch(() => {});
    return reply.send({ success: true, message: "If that email exists, a reset link was sent." });
  });

  f.post("/change-password", {
    // The token cannot be guessed, and a class may set its passwords together.
    config: { rateLimit: perIpRateLimit(100) },
    schema: { body: ChangePasswordSchema },
  }, async (request, reply) => {
    await changePasswordService(request.body.resetId, request.body.newPassword);
    return reply.send({ success: true, message: "Password updated successfully." });
  });

  f.post("/register-student", {
    preHandler: requireInstructor(),
    schema: { body: RegisterStudentSchema },
  }, async (request, reply) => {
    const requester = request.user;
    const student = await registerStudentService({
      ...request.body,
      createdBy: requester.id,
    });
    return reply.code(201).send({
      success: true,
      message: "Student registered successfully.",
      user: await toUserSummary(student),
    });
  });

  f.get("/students", {
    preHandler: requireInstructor(),
  }, async (request, reply) => {
    const requester = request.user;
    const students = await getRegisteredStudentsService(requester.id, requester.role);
    return reply.send({ success: true, students });
  });

  // GET, PUT and DELETE /api/auth/gemini-key, and POST …/test: the key instructors generate with.
  registerGeminiKeyRoutes(app, {
    path: "/gemini-key",
    guard: requireInstructor,
    removedMessage: "Gemini API key removed.",
  });
}
