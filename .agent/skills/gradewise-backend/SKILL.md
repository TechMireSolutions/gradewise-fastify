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
  preHandler: requireInstructor(),
  schema: { params: IdParamSchema, body: ThingSchema },
}, async (request, reply) => {
  const { id, role } = request.user;
  const data = await doThingService(request.params.id, id, role, request.body);
  return reply.send({ success: true, data });
});
```

4. Check ownership in the service (`loadAssessmentForManagement` for assessments).
5. Public or student-accessible: add it to the list in `src/route-access.test.ts`.

## Change the database

Edit `src/db/schema.ts`, run `npm run db:generate`, review the SQL, and commit it with `drizzle/meta/`.

## Add AI work

Use `generateContent()` with `maxOutputTokens` and a limit from `ai/timeouts.ts`. Parse the output with `parseAiJson()` (`ai/parse-json.ts`). If a student waits on it, queue it (`queue/index.ts`) or give it a fallback.

## Test without a database

Mock `../../db/index.js` with a chainable stub, as in `student-attempts.service.test.ts`. Prefer moving the algorithm into a pure function.
