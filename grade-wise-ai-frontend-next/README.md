# Gradewise AI frontend

Next.js 16 app for the Gradewise AI assessment platform. It talks to the Fastify API in `../grade-wise-ai-backend-fastify`.

## Run it

Needs Node 24 or newer and the backend running on port 5005.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm run start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run test:unit` | Unit tests (`src/**/*.test.js`) |
| `npm run test:e2e` | Playwright tests against the production build on port 3000 |

## Where things are

| Path | Contents |
|---|---|
| `src/app` | Routes: thin pages that render a view |
| `src/views` | Page UI and its hooks, by role |
| `src/features` | API calls and stores, by domain |
| `src/components` | Reusable UI |
| `src/config` | Shared constants: roles, storage keys, assessment limits |
| `src/schemas` | Zod schemas |
| `src/hooks`, `src/lib`, `src/utils` | Shared logic |

Coding rules are in `../.claude/rules/frontend_rules.md`.
