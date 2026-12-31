import "./lib/load-env.js";
import { startAssessmentWorker } from "./queue/index.js";
import { startInvitationWorker } from "./queue/invitations.js";

const worker = startAssessmentWorker();
const invitationWorker = startInvitationWorker();

if (!worker) {
  console.error("[Worker] REDIS_URL is required to run the assessment worker.");
  process.exit(1);
}

console.log("[Worker] Assessment generation and invitation workers started");

process.on("SIGTERM", async () => {
  await Promise.all([worker.close(), invitationWorker?.close()]);
  process.exit(0);
});
