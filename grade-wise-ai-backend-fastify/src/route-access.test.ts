import { beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import type { Role } from "./constants/roles.js";
import { authenticate } from "./hooks/authenticate.js";

type Handler = (request: unknown, reply: unknown) => unknown;
type Route = { name: string; handlers: Handler[] };

/**
 * Module routes reachable without signing in. Adding one must be a deliberate
 * choice. ("/" and "/api/health" live in app.ts itself and are not listed.)
 */
const PUBLIC_ROUTES = [
  "GET /api/auth/verify/:token",
  "POST /api/auth/change-password",
  "POST /api/auth/forget-account",
  "POST /api/auth/forgot-password",
  "POST /api/auth/google-auth",
  "POST /api/auth/login",
  "POST /api/auth/logout",
  "POST /api/auth/remembered-login",
  "POST /api/auth/resend-verification",
  "POST /api/auth/signup",
  "GET /api/public-settings",
  "POST /api/institutes/invitations/accept",
  "POST /api/institutes/invitations/view",
];

/** Everything a signed-in student may call; services then check ownership. */
const STUDENT_ROUTES = [
  "DELETE /api/taking/byok/key",
  "GET /api/assessments/:id",
  "GET /api/auth/me",
  "GET /api/config/byok-policy",
  "GET /api/student-analytics/assessment/:id",
  "GET /api/student-analytics/assessment/:id/questions",
  "GET /api/student-analytics/assessments",
  "GET /api/student-analytics/exams",
  "GET /api/student-analytics/report",
  "GET /api/taking/assessments/:assessmentId/attempts/:attemptId/status",
  "GET /api/taking/byok/key",
  "GET /api/taking/submissions/:submissionId",
  "POST /api/taking/assessments/:assessmentId/start",
  "POST /api/taking/assessments/:assessmentId/submit",
  "POST /api/taking/byok/key/test",
  "POST /api/taking/byok/test",
  "PUT /api/taking/byok/key",
];

const routes: Route[] = [];

beforeAll(async () => {
  const app = buildApp();
  app.addHook("onRoute", (route) => {
    for (const method of [route.method].flat()) {
      if (method === "HEAD" || method === "OPTIONS") continue;
      const path = route.url.length > 1 ? route.url.replace(/\/$/, "") : route.url;
      const name = `${method} ${path}`;
      const handlers = [route.preHandler ?? []].flat() as Handler[];
      if (!routes.some((known) => known.name === name)) routes.push({ name, handlers });
    }
  });
  await app.ready();
  await app.close();
});

/** Runs a route's role checks (everything after sign-in) for one role. */
async function allows(route: Route, role: string): Promise<boolean> {
  let rejected = false;
  const reply = {
    code: () => reply,
    send: () => {
      rejected = true;
      return reply;
    },
  };
  for (const handler of route.handlers) {
    if (handler !== (authenticate as Handler)) await handler({ user: { id: 1, role } }, reply);
  }
  return !rejected;
}

/** One task of each role, and the lowest role that may do it. Higher roles must be able to as well. */
const TASKS: Array<[task: string, route: string, lowest: Role]> = [
  ["see own exams", "GET /api/student-analytics/assessments", "student"],
  ["take an exam", "POST /api/taking/assessments/:assessmentId/start", "student"],
  ["submit an exam", "POST /api/taking/assessments/:assessmentId/submit", "student"],
  ["see own results", "GET /api/taking/submissions/:submissionId", "student"],
  ["save an own AI key for grading", "PUT /api/taking/byok/key", "student"],
  ["create an assessment", "POST /api/assessments", "instructor"],
  ["edit an assessment", "PUT /api/assessments/:id", "instructor"],
  ["delete an assessment", "DELETE /api/assessments/:id", "instructor"],
  ["enroll students", "POST /api/assessments/:id/enrollments", "instructor"],
  ["take an own exam", "POST /api/assessments/:id/enrollments/me", "instructor"],
  ["register students", "POST /api/students/import", "instructor"],
  ["print a paper", "POST /api/assessments/:id/print", "instructor"],
  ["see student results", "GET /api/instructor-analytics/assessment/:id/students", "instructor"],
  ["see the average of own classes", "GET /api/instructor-analytics/summary", "instructor"],
  ["see an institute's results", "GET /api/institutes/:id/analytics", "instructor"],
  ["work in an institute", "GET /api/institutes/:id", "instructor"],
  ["create an institute", "POST /api/institutes", "admin"],
  ["see every institute", "GET /api/institutes/all", "admin"],
  ["see results by institute and teacher", "GET /api/admin/analytics", "admin"],
  ["list users", "GET /api/admin/users", "admin"],
  ["add a user", "POST /api/admin/users", "admin"],
  ["change a role", "PUT /api/admin/users/:userId/role", "admin"],
  ["stop an account", "POST /api/admin/users/:userId/stop", "admin"],
  ["start an account again", "POST /api/admin/users/:userId/start", "admin"],
  ["read the activity log", "GET /api/admin/activity", "admin"],
  ["see AI keys", "GET /api/config", "admin"],
  ["add AI keys", "POST /api/config/ai-keys/add", "admin"],
  ["remove AI keys", "POST /api/config/ai-keys/delete", "admin"],
  ["erase personal data", "POST /api/admin/users/:userId/erase", "super_admin"],
  ["see the mail account", "GET /api/config/email", "super_admin"],
  ["change the mail account", "PUT /api/config/email", "super_admin"],
  ["change the limits", "PUT /api/config/settings/limits", "super_admin"],
  ["hand over the super admin role", "POST /api/admin/hand-over", "super_admin"],
];
const LOWEST_FIRST: Role[] = ["student", "instructor", "admin", "super_admin"];

describe("API route access", () => {
  it.each(TASKS)("%s: open to its role and those above, closed below", async (_task, name, lowest) => {
    const route = routes.find((known) => known.name === name);
    if (!route) throw new Error(`No route ${name}`);
    for (const [rank, role] of LOWEST_FIRST.entries()) {
      expect([role, await allows(route, role)]).toEqual([role, rank >= LOWEST_FIRST.indexOf(lowest)]);
    }
  });

  it("never lets a role do what the role above it cannot", async () => {
    for (const route of routes) {
      if (!route.handlers.includes(authenticate as Handler)) continue;
      const access = [];
      for (const role of LOWEST_FIRST) access.push(await allows(route, role));
      expect([route.name, access]).toEqual([route.name, [...access].sort()]);
    }
  });

  it("requires sign-in everywhere except the known public routes", () => {
    const open = routes.filter((r) => !r.handlers.includes(authenticate as Handler));
    expect(open.map((r) => r.name).sort()).toEqual([...PUBLIC_ROUTES].sort());
  });

  it("lets students reach only the student routes", async () => {
    const reachable: string[] = [];
    for (const route of routes) {
      if (!route.handlers.includes(authenticate as Handler)) continue;
      if (await allows(route, "student")) reachable.push(route.name);
    }
    expect(reachable.sort()).toEqual([...STUDENT_ROUTES].sort());
  });

  it("keeps AI keys and user management away from instructors", async () => {
    for (const route of routes) {
      const isOpenPolicy = route.name === "GET /api/config/byok-policy";
      if (/ \/api\/(config|admin)(\/|$)/.test(route.name) && !isOpenPolicy) {
        expect([route.name, await allows(route, "instructor")]).toEqual([route.name, false]);
      }
    }
  });

  it("gives the super admin only the Settings page, handing over and erasing that admins do not have", async () => {
    const reserved: string[] = [];
    for (const route of routes) {
      if (route.handlers.includes(authenticate as Handler) && !(await allows(route, "admin"))) reserved.push(route.name);
    }
    expect(reserved.sort()).toEqual([
      "DELETE /api/config/email",
      "DELETE /api/config/settings/:group",
      "GET /api/config/email",
      "GET /api/config/settings",
      "POST /api/admin/hand-over",
      "POST /api/admin/users/:userId/erase",
      "POST /api/config/email/test",
      "PUT /api/config/email",
      "PUT /api/config/settings/contact",
      "PUT /api/config/settings/exams",
      "PUT /api/config/settings/google",
      "PUT /api/config/settings/limits",
      "PUT /api/config/settings/protection",
      "PUT /api/config/settings/recaptcha",
    ]);
  });

  it("has no way to delete an account", () => {
    expect(routes.filter(({ name }) => /^DELETE \/api\/(admin\/)?users/.test(name))).toEqual([]);
  });
});
