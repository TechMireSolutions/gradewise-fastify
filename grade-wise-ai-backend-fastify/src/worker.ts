import "./lib/load-env.js";
import { startAssessmentWorker } from "./queue/index.js";
import { startPreparationWorker } from "./queue/exam-preparation.js";
import { startInvitationWorker } from "./queue/invitations.js";

const worker = startAssessmentWorker();
const invitationWorker = startInvitationWorker();
const preparationWorker = startPreparationWorker();

if (!worker) {
  console.error("[Worker] REDIS_URL is required to run the assessment worker.");
  process.exit(1);
}

console.log("[Worker] Assessment generation, exam preparation and invitation workers started");

process.on("SIGTERM", async () => {
  await Promise.all([worker.close(), invitationWorker?.close(), preparationWorker?.close()]);
  process.exit(0);
});
