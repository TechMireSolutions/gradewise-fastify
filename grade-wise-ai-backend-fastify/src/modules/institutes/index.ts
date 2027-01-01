import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireAdmin, requireInstructor } from "../../hooks/guards.js";
import { perIpRateLimit, perUserRateLimit } from "../../plugins/rate-limit.js";
import { IdParamSchema, SaveGeminiKeySchema } from "../../schemas/common.js";
import { InstituteAnalyticsQuerySchema } from "../analytics/analytics.schema.js";
import { requireInstituteOwner } from "./institute-access.js";
import { removeInstituteKey, saveInstituteKey, testInstituteKey } from "./institute-ai-key.service.js";
import { getInstituteAnalyticsService, getInstituteStudentReportService } from "./institute-analytics.service.js";
import {
  addClassMembersService,
  copyClassService,
  createClassService,
  deleteClassService,
  listClassesService,
  removeClassMembersService,
  updateClassService,
} from "./institute-classes.service.js";
import {
  acceptInvitationService,
  cancelInvitationService,
  inviteStaffService,
  resendInvitationService,
  viewInvitationService,
} from "./institute-invitations.service.js";
import { changeStaffRoleService, listStaffService, removeStaffService } from "./institute-staff.service.js";
import { listStudentsService, removeStudentService, updateStudentService } from "./institute-students.service.js";
import {
  AcceptInvitationSchema,
  ChangeStaffRoleSchema,
  ClassMembersSchema,
  ClassParamsSchema,
  ClassSchema,
  CreateInstituteSchema,
  InvitationParamsSchema,
  InviteStaffSchema,
  RemoveStaffSchema,
  StudentsQuerySchema,
  UpdateInstituteSchema,
  UpdateStudentSchema,
  UserParamsSchema,
  ViewInvitationSchema,
} from "./institutes.schema.js";
import {
  createInstituteService,
  deleteInstituteService,
  getInstituteService,
  listAllInstitutesService,
  listMyInstitutesService,
  updateInstituteService,
} from "./institutes.service.js";

/**
 * Institutes with their people, classes and settings, under /api/institutes. The guards only
 * check the account. The services check what someone may do in that institute.
 */
export default async function institutesModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // ─── Public: the link in the invitation email ───────────────────────────────
  // The token is sent in the body, so that it is never written to an access log.

  f.post("/invitations/view", {
    config: { rateLimit: perIpRateLimit(60) },
    schema: { body: ViewInvitationSchema },
  }, async ({ body }, reply) =>
    reply.send({ success: true, data: await viewInvitationService(body.token) })
  );

  f.post("/invitations/accept", {
    config: { rateLimit: perIpRateLimit(20) },
    schema: { body: AcceptInvitationSchema },
  }, async ({ body }, reply) =>
    reply.send({ success: true, data: await acceptInvitationService(body) })
  );

  // ─── Results, for the owner and admins ──────────────────────────────────────

  f.get("/:id/analytics", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, querystring: InstituteAnalyticsQuerySchema },
  }, async ({ params, query, user }, reply) =>
    reply.send({ success: true, data: await getInstituteAnalyticsService(params.id, query, user) })
  );

  f.get("/:id/analytics/students/:userId", {
    preHandler: requireInstructor(),
    schema: { params: UserParamsSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getInstituteStudentReportService(params.id, params.userId, user) })
  );

  // ─── Institutes ─────────────────────────────────────────────────────────────

  f.get("/", { preHandler: requireInstructor() }, async ({ user }, reply) =>
    reply.send({ success: true, data: await listMyInstitutesService(user) })
  );

  f.get("/all", { preHandler: requireAdmin() }, async (_request, reply) =>
    reply.send({ success: true, data: await listAllInstitutesService() })
  );

  f.post("/", {
    preHandler: requireAdmin(),
    schema: { body: CreateInstituteSchema },
  }, async ({ body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createInstituteService(body, user) })
  );

  f.get("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getInstituteService(params.id, user) })
  );

  f.put("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: UpdateInstituteSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await updateInstituteService(params.id, body, user) })
  );

  f.delete("/:id", {
    preHandler: requireAdmin(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await deleteInstituteService(params.id, user);
    return reply.send({ success: true, message: "Institute deleted." });
  });

  // ─── AI key ─────────────────────────────────────────────────────────────────

  f.put("/:id/ai-key", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { params: IdParamSchema, body: SaveGeminiKeySchema },
  }, async ({ params, body, user }, reply) => {
    await requireInstituteOwner(params.id, user);
    return reply.send({ success: true, data: await saveInstituteKey(params.id, body.apiKey) });
  });

  f.delete("/:id/ai-key", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await requireInstituteOwner(params.id, user);
    return reply.send({ success: true, data: await removeInstituteKey(params.id) });
  });

  f.post("/:id/ai-key/test", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await requireInstituteOwner(params.id, user);
    return reply.send({ success: true, data: await testInstituteKey(params.id) });
  });

  // ─── Staff ──────────────────────────────────────────────────────────────────

  f.get("/:id/staff", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await listStaffService(params.id, user) })
  );

  f.put("/:id/staff/:userId", {
    preHandler: requireInstructor(),
    schema: { params: UserParamsSchema, body: ChangeStaffRoleSchema },
  }, async ({ params, body, user }, reply) => {
    await changeStaffRoleService(params.id, params.userId, body.role, user);
    return reply.send({ success: true, message: "Role changed." });
  });

  f.post("/:id/staff/:userId/remove", {
    preHandler: requireInstructor(),
    schema: { params: UserParamsSchema, body: RemoveStaffSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({
      success: true,
      data: await removeStaffService(params.id, params.userId, body.successorId, user),
    })
  );

  f.post("/:id/invitations", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(60) },
    schema: { params: IdParamSchema, body: InviteStaffSchema },
  }, async ({ params, body, user }, reply) =>
    reply.code(201).send({ success: true, data: await inviteStaffService(params.id, body, user) })
  );

  f.post("/:id/invitations/:invitationId/resend", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(60) },
    schema: { params: InvitationParamsSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await resendInvitationService(params.id, params.invitationId, user) })
  );

  f.delete("/:id/invitations/:invitationId", {
    preHandler: requireInstructor(),
    schema: { params: InvitationParamsSchema },
  }, async ({ params, user }, reply) => {
    await cancelInvitationService(params.id, params.invitationId, user);
    return reply.send({ success: true, message: "Invitation withdrawn." });
  });

  // ─── Students. They are added through /api/students/import. ─────────────────

  f.get("/:id/students", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(300) },
    schema: { params: IdParamSchema, querystring: StudentsQuerySchema },
  }, async ({ params, query, user }, reply) =>
    reply.send({ success: true, data: await listStudentsService(params.id, query, user) })
  );

  f.put("/:id/students/:userId", {
    preHandler: requireInstructor(),
    schema: { params: UserParamsSchema, body: UpdateStudentSchema },
  }, async ({ params, body, user }, reply) => {
    await updateStudentService(params.id, params.userId, body, user);
    return reply.send({ success: true, message: "Student updated." });
  });

  f.delete("/:id/students/:userId", {
    preHandler: requireInstructor(),
    schema: { params: UserParamsSchema },
  }, async ({ params, user }, reply) => {
    await removeStudentService(params.id, params.userId, user);
    return reply.send({ success: true, message: "Student removed from the institute." });
  });

  // ─── Classes ────────────────────────────────────────────────────────────────

  f.get("/:id/classes", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await listClassesService(params.id, user) })
  );

  f.post("/:id/classes", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: ClassSchema },
  }, async ({ params, body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createClassService(params.id, body, user) })
  );

  f.put("/:id/classes/:classId", {
    preHandler: requireInstructor(),
    schema: { params: ClassParamsSchema, body: ClassSchema },
  }, async ({ params, body, user }, reply) => {
    await updateClassService(params.id, params.classId, body, user);
    return reply.send({ success: true, message: "Class updated." });
  });

  f.delete("/:id/classes/:classId", {
    preHandler: requireInstructor(),
    schema: { params: ClassParamsSchema },
  }, async ({ params, user }, reply) => {
    await deleteClassService(params.id, params.classId, user);
    return reply.send({ success: true, message: "Class deleted." });
  });

  f.post("/:id/classes/:classId/copy", {
    preHandler: requireInstructor(),
    schema: { params: ClassParamsSchema, body: ClassSchema },
  }, async ({ params, body, user }, reply) =>
    reply.code(201).send({ success: true, data: await copyClassService(params.id, params.classId, body, user) })
  );

  f.post("/:id/classes/:classId/members", {
    preHandler: requireInstructor(),
    schema: { params: ClassParamsSchema, body: ClassMembersSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({
      success: true,
      data: await addClassMembersService(params.id, params.classId, body.userIds, user),
    })
  );

  f.post("/:id/classes/:classId/members/remove", {
    preHandler: requireInstructor(),
    schema: { params: ClassParamsSchema, body: ClassMembersSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({
      success: true,
      data: await removeClassMembersService(params.id, params.classId, body.userIds, user),
    })
  );
}
