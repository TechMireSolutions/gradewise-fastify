import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAdmin, requireSuperAdmin } from "../../hooks/guards.js";
import { AnalyticsQuerySchema } from "../analytics/analytics.schema.js";
import { UserIdParamSchema } from "../../schemas/common.js";
import {
  AdminUsersQuerySchema,
  ChangeRoleBodySchema,
  CreateAdminUserBodySchema,
} from "./admin.schema.js";
import {
  getAdminOverviewService,
  getAdminUsersService,
  changeUserRoleService,
  removeUserService,
  createAdminUserService,
} from "./admin.service.js";
import { getSiteAnalyticsService } from "./site-analytics.service.js";

export default async function adminModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // Overview metrics for Admin Dashboard
  f.get("/overview", {
    preHandler: requireAdmin(),
  }, async (request, reply) => {
    const data = await getAdminOverviewService(request.user.role);
    return reply.send({ success: true, data });
  });

  // Results by institute and by teacher
  f.get("/analytics", {
    preHandler: requireAdmin(),
    schema: { querystring: AnalyticsQuerySchema.pick({ period: true }) },
  }, async ({ query, user }, reply) =>
    reply.send({ success: true, data: await getSiteAnalyticsService(query.period, user.role) })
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
    const user = await createAdminUserService({ ...request.body, createdBy: request.user.id });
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
    const requester = request.user;
    const updated = await changeUserRoleService(
      request.params.userId,
      request.body.newRole,
      requester.id,
      requester.role
    );
    return reply.send({
      success: true,
      message: "Role updated successfully.",
      user: updated,
    });
  });

  // Delete user (super_admin only)
  f.delete("/users/:userId", {
    preHandler: requireSuperAdmin(),
    schema: { params: UserIdParamSchema },
  }, async (request, reply) => {
    const requester = request.user;
    await removeUserService(request.params.userId, requester.id);
    return reply.send({ success: true, message: "User deleted successfully." });
  });
}
