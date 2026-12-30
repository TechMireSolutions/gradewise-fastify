---
name: gradewise-backend
description: "Recipes for the Gradewise Fastify backend: add a route, change the schema, add AI work, write tests."
---

# Backend recipes

Constraints are in `.claude/rules/backend_rules.md`; business rules in `.claude/rules/domain_rules.md`. Read them if they are not already loaded.

## Add a route

1. Define the Zod body in `modules/<domain>/<domain>.schema.ts`; reuse param schemas from `schemas/common.ts`.
2. Put the logic in a service that throws `AppError` subclasses.
3. Register it in `modules/<domain>/index.ts`:

```ts
f.post("/:id/thing", {
  preHandler: [authenticate, authorize(...INSTRUCTOR_ROLES)],
  schema: { params: IdParamSchema, body: ThingSchema },
}, async (request, reply) => {
  try {
    const user = request.user as { id: number; role: string };
    const data = await doThingService(request.params.id, user.id, user.role, request.body);
    return reply.send({ success: true, data });
  } catch (err) {
    const { statusCode, message } = toHttpError(err);
    return reply.code(statusCode).send({ success: false, message });
  }
});
```

4. Check ownership in the service (`loadAssessmentForManagement` for assessments).
5. Public or student-accessible: add it to the list in `src/route-access.test.ts`.

## Change the database

Edit `src/db/schema.ts`, run `npm run db:generate`, review the SQL, and commit it with `drizzle/meta/`.

## Add AI work

Use `generateContent()` with `maxOutputTokens` and a limit from `ai/timeouts.ts`. Parse the output defensively. If a student waits on it, queue it (`queue/index.ts`) or give it a fallback.

## Test without a database

Mock `../../db/index.js` with a chainable stub, as in `student-attempts.service.test.ts`. Prefer moving the algorithm into a pure function.
