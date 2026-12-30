import { beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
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
  "GET /api/student-analytics/overview",
  "GET /api/student-analytics/performance",
  "GET /api/student-analytics/recommendations",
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

describe("API route access", () => {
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

  it("keeps AI keys for super admins and user management away from instructors", async () => {
    for (const route of routes) {
      if (route.name.includes("/api/config/") && !route.name.startsWith("GET /api/config/byok-policy")) {
        expect([route.name, await allows(route, "admin")]).toEqual([route.name, false]);
      }
      if (route.name.includes("/api/admin/")) {
        expect([route.name, await allows(route, "instructor")]).toEqual([route.name, false]);
      }
    }
  });
});
