import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAdmin, requireSuperAdmin } from "../../hooks/guards.js";
import { AnalyticsQuerySchema } from "../analytics/analytics.schema.js";
import { UserIdParamSchema } from "../../schemas/common.js";
import {
  ActivityQuerySchema,
  AdminUsersQuerySchema,
  ChangeRoleBodySchema,
  CreateAdminUserBodySchema,
  HandOverBodySchema,
} from "./admin.schema.js";
import {
  getAdminOverviewService,
  getAdminUsersService,
  changeUserRoleService,
  createAdminUserService,
} from "./admin.service.js";
import { perUserRateLimit } from "../../plugins/rate-limit.js";
import { eraseUserService, handOverService, startUserService, stopUserService } from "./account-status.service.js";
import { listActivityService } from "./activity-log.js";
import { getSiteAnalyticsService } from "./site-analytics.service.js";

export default async function adminModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // Overview metrics for Admin Dashboard
  f.get("/overview", {
    preHandler: requireAdmin(),
  }, async (_request, reply) => {
    const data = await getAdminOverviewService();
    return reply.send({ success: true, data });
  });

  // Results by institute and by teacher
  f.get("/analytics", {
    preHandler: requireAdmin(),
    schema: { querystring: AnalyticsQuerySchema.pick({ period: true }) },
  }, async ({ query }, reply) =>
    reply.send({ success: true, data: await getSiteAnalyticsService(query.period) })
  );

  // User list with optional pagination, search, and role filtering
  f.get("/users", {
    preHandler: requireAdmin(),
    schema: { querystring: AdminUsersQuerySchema },
  }, async (request, reply) => {
    const result = await getAdminUsersService(request.query, request.user.role);
    return reply.send({
      success: true,
      users: result.users,
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
  });

  // Create user with designated role (Admin / Super Admin)
  f.post("/users", {
    preHandler: requireAdmin(),
    schema: { body: CreateAdminUserBodySchema },
  }, async (request, reply) => {
    const user = await createAdminUserService(request.body, request.user);
    return reply.code(201).send({
      success: true,
      message: "User created successfully.",
      user,
    });
  });

  // Change user role
  f.put("/users/:userId/role", {
    preHandler: requireAdmin(),
    schema: {
      params: UserIdParamSchema,
      body: ChangeRoleBodySchema,
    },
  }, async (request, reply) => {
    await changeUserRoleService(request.params.userId, request.body.newRole, request.user);
    return reply.send({ success: true, message: "Role updated successfully." });
  });

  // Accounts are never deleted. A stopped one cannot sign in; everything it made stays.
  f.post("/users/:userId/stop", {
    preHandler: requireAdmin(),
    schema: { params: UserIdParamSchema },
  }, async ({ params, user }, reply) => {
    await stopUserService(params.userId, user);
    return reply.send({ success: true, message: "Account stopped." });
  });

  f.post("/users/:userId/start", {
    preHandler: requireAdmin(),
    schema: { params: UserIdParamSchema },
  }, async ({ params, user }, reply) => {
    await startUserService(params.userId, user);
    return reply.send({ success: true, message: "Account started again." });
  });

  // For people who ask for their data to be deleted. It cannot be undone.
  f.post("/users/:userId/erase", {
    preHandler: requireSuperAdmin(),
    schema: { params: UserIdParamSchema },
  }, async ({ params, user }, reply) => {
    await eraseUserService(params.userId, user);
    return reply.send({ success: true, message: "Personal data erased." });
  });

  f.post("/hand-over", {
    preHandler: requireSuperAdmin(),
    config: { rateLimit: perUserRateLimit(10) },
    schema: { body: HandOverBodySchema },
  }, async ({ body, user }, reply) => {
    await handOverService(body, user);
    return reply.send({ success: true, message: "The super admin role was handed over." });
  });

  f.get("/activity", {
    preHandler: requireAdmin(),
    schema: { querystring: ActivityQuerySchema },
  }, async ({ query }, reply) =>
    reply.send({ success: true, data: await listActivityService(query) })
  );
}
