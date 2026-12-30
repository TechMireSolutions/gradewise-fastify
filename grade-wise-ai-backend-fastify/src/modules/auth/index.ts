import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { authenticate } from "../../hooks/authenticate.js";
import { authorize } from "../../hooks/authorize.js";
import { ADMIN_ROLES, INSTRUCTOR_ROLES } from "../../constants/roles.js";
import { UserIdParamSchema, VerifyTokenParamSchema } from "../../schemas/common.js";
import { verifyCaptcha } from "../../utils/captcha.js";
import { toHttpError } from "../../utils/errors.js";
import { AUTH_COOKIE_NAME, setAuthCookie, clearAuthCookie } from "../../utils/auth-cookie.js";
import {
  clearRememberCookie,
  getRememberCookie,
  setRememberCookie,
} from "../../utils/remember-token.js";
import { findUserById } from "./auth.service.js";
import {
  SignupSchema,
  LoginSchema,
  GoogleAuthSchema,
  RememberedLoginSchema,
  RegisterStudentSchema,
  ChangeRoleSchema,
  ForgotPasswordSchema,
  ChangePasswordSchema,
  GeminiKeySchema,
} from "./auth.schema.js";
import {
  getInstructorGeminiKeyStatus,
  removeInstructorGeminiKey,
  saveInstructorGeminiKey,
  testSavedInstructorGeminiKey,
} from "../config/byok.service.js";
import {
  signupService,
  loginService,
  googleAuthService,
  rememberedLoginService,
  verifyEmailService,
  forgotPasswordService,
  changePasswordService,
  registerStudentService,
  getRegisteredStudentsService,
  changeRoleService,
  removeUserService,
  getAllUsers,
} from "./auth.service.js";

export default async function authModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.post("/signup", {
    config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
    schema: { body: SignupSchema },
  }, async (request, reply) => {
    try {
      await verifyCaptcha(request.body.captchaToken);
      const { user, emailSent } = await signupService(request.body);
      const sessionIssued = user.verified;
      if (sessionIssued) {
        const token = app.jwt.sign({ id: user.id, email: user.email, role: user.role });
        setAuthCookie(reply, token);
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
          ? { id: user.id, name: user.name, email: user.email, role: user.role, verified: user.verified }
          : undefined,
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/login", {
    config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
    schema: { body: LoginSchema },
  }, async (request, reply) => {
    try {
      await verifyCaptcha(request.body.captchaToken);
      const user = await loginService(request.body);
      const token = app.jwt.sign({ id: user.id, email: user.email, role: user.role });
      setAuthCookie(reply, token);
      setRememberCookie(reply, user);
      return reply.send({
        success: true,
        message: "Login successful",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          userRole: user.role,
          routeRole: user.role,
          verified: user.verified,
          provider: user.provider,
        },
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/google-auth", {
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { body: GoogleAuthSchema },
  }, async (request, reply) => {
    try {
      const user = await googleAuthService(request.body);
      const token = app.jwt.sign({ id: user.id, email: user.email, role: user.role });
      setAuthCookie(reply, token);
      setRememberCookie(reply, user);
      return reply.send({
        success: true,
        message: "Google authentication successful",
        user: { id: user.id, name: user.name, email: user.email, role: user.role, verified: user.verified },
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/remembered-login", {
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { body: RememberedLoginSchema },
  }, async (request, reply) => {
    const { userId } = request.body;
    try {
      const user = await rememberedLoginService(userId, getRememberCookie(request, userId));
      const token = app.jwt.sign({ id: user.id, email: user.email, role: user.role });
      setAuthCookie(reply, token);

      return reply.send({
        success: true,
        message: "Remembered account sign-in successful",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          userRole: user.role,
          routeRole: user.role,
          verified: user.verified,
          provider: user.provider,
        },
      });
    } catch (err) {
      clearRememberCookie(reply, userId);
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/forget-account", {
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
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
    preHandler: [authenticate],
  }, async (request, reply) => {
    try {
      const jwtUser = request.user as { id: number };
      const user = await findUserById(jwtUser.id);
      if (!user) {
        return reply.code(404).send({ success: false, message: "User not found" });
      }
      return reply.send({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          verified: user.verified,
          provider: user.provider,
        },
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.get("/verify/:token", {
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { params: VerifyTokenParamSchema },
  }, async (request, reply) => {
    try {
      const result = await verifyEmailService(request.params.token);
      return reply.send({ success: true, ...result });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/forgot-password", {
    config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
    schema: { body: ForgotPasswordSchema },
  }, async (request, reply) => {
    await forgotPasswordService(request.body.email).catch(() => {});
    return reply.send({ success: true, message: "If that email exists, a reset link was sent." });
  });

  f.post("/change-password", {
    config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
    schema: { body: ChangePasswordSchema },
  }, async (request, reply) => {
    try {
      await changePasswordService(request.body.resetId, request.body.newPassword);
      return reply.send({ success: true, message: "Password updated successfully." });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.post("/register-student", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
    schema: { body: RegisterStudentSchema },
  }, async (request, reply) => {
    try {
      const requester = request.user as { id: number; role: string };
      const student = await registerStudentService({
        ...request.body,
        createdBy: requester.id,
      });
      return reply.code(201).send({
        success: true,
        message: "Student registered successfully.",
        user: { id: student.id, name: student.name, email: student.email, role: student.role },
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.get("/students", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
  }, async (request, reply) => {
    try {
      const requester = request.user as { id: number; role: string };
      const students = await getRegisteredStudentsService(requester.id, requester.role);
      return reply.send({ success: true, students });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.get("/users", {
    preHandler: [authenticate, authorize(...ADMIN_ROLES)],
  }, async (_request, reply) => {
    try {
      const allUsers = await getAllUsers();
      return reply.send({ success: true, users: allUsers });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.put("/change-role", {
    preHandler: [authenticate, authorize(...ADMIN_ROLES)],
    schema: { body: ChangeRoleSchema },
  }, async (request, reply) => {
    try {
      const requester = request.user as { id: number; role: string };
      const updated = await changeRoleService(
        request.body.userId,
        request.body.newRole,
        requester.id,
        requester.role
      );
      return reply.send({
        success: true,
        message: "Role updated successfully.",
        user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role },
      });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  f.delete("/users/:userId", {
    preHandler: [authenticate, authorize("super_admin")],
    schema: { params: UserIdParamSchema },
  }, async (request, reply) => {
    try {
      const requester = request.user as { id: number };
      await removeUserService(request.params.userId, requester.id);
      return reply.send({ success: true, message: "User deleted successfully." });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // GET /api/auth/gemini-key — instructor-role users read only their key status.
  f.get("/gemini-key", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await getInstructorGeminiKeyStatus(user.id);
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // PUT /api/auth/gemini-key — save an encrypted Gemini key for instructor AI generation.
  f.put("/gemini-key", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { body: GeminiKeySchema },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await saveInstructorGeminiKey(user.id, request.body.apiKey);
      return reply.send({ success: true, message: "Gemini API key saved.", data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // POST /api/auth/gemini-key/test — verify the saved instructor key.
  f.post("/gemini-key/test", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await testSavedInstructorGeminiKey(user.id);
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // DELETE /api/auth/gemini-key — remove the saved instructor key.
  f.delete("/gemini-key", {
    preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await removeInstructorGeminiKey(user.id);
      return reply.send({ success: true, message: "Gemini API key removed.", data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });
}
