---
description: "Gradewise CI, production deployment, PM2 and the shared production server."
paths:
  - ".github/**"
  - "ecosystem.config.cjs"
  - "scripts/**"
globs: ".github/**, ecosystem.config.cjs, scripts/**"
alwaysApply: false
trigger: glob
---

# Deployment rules

- Merging to `main` runs CI; when it passes, `deploy.yml` deploys that exact commit over SSH: sync, install, build, migrate, restart PM2, health check, save the PM2 list. The frontend is built into `.next-build` while the live site goes on serving `.next`, and `scripts/swap-frontend-build.sh` changes them over, so the site is interrupted only for the restart. Never delete or build into `.next` under a running site: its pages would name files that are gone. Markdown-only changes skip CI and deployment.
- The server hosts other apps. Touch only `gradewise-api`, `gradewise-worker` and `gradewise-frontend`. Never bind or kill port 5005 there, and never change the server's default Node.
- Production sets `PORT=8000`; the health checks and `scripts/setup-production-proxy.sh` depend on it.
- The deploy installs its own Node 24 for Gradewise. To upgrade, change `NODE_VERSION` and both checksums in `deploy.yml`.
- `ENCRYPTION_KEY` is generated once if missing and must never change.
- The `ci-gate` job ("All Checks Passed") combines the backend and frontend jobs. Check it before merging.
- Local port in use: `pm2 delete <duplicate>`, then `pm2 restart <name>`.
