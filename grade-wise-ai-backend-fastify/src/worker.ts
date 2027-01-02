import "./lib/load-env.js";
import { startAssessmentWorker } from "./queue/index.js";
import { startPreparationWorker } from "./queue/exam-preparation.js";
import { startInvitationWorker } from "./queue/invitations.js";
import { startSourceWorkers } from "./queue/source-reading.js";

const worker = startAssessmentWorker();
const invitationWorker = startInvitationWorker();
const preparationWorker = startPreparationWorker();
const sourceWorkers = startSourceWorkers();

if (!worker) {
  console.error("[Worker] REDIS_URL is required to run the assessment worker.");
  process.exit(1);
}

console.log("[Worker] Assessment generation, exam preparation, source reading and invitation workers started");

process.on("SIGTERM", async () => {
  await Promise.all([worker.close(), invitationWorker?.close(), preparationWorker?.close(), sourceWorkers?.close()]);
  process.exit(0);
});
