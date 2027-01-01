import "../lib/load-env.js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { db, assessments, assessmentAttempts, generatedQuestions, markChanges, studentAnswers } from "./index.js";
import {
  findCorrection,
  isPlaceholderQuestion,
  type Correction,
} from "../modules/student-assessments/past-exam-corrections.js";
import { recalculateAttemptScore } from "../modules/student-assessments/student-regrade.service.js";

/**
 * Corrects grades from exams taken before the exam-grading fixes.
 *
 *   npm run db:regrade                          preview only, changes nothing
 *   npm run db:regrade -- --apply               save the corrections
 *   npm run db:regrade -- --apply --keep-higher never lower a student's mark
 *   npm run db:regrade -- --restore <file>      undo using a saved backup
 *
 * Written answers are cleared here and graded by the running API's sweep. Marks that a teacher changed
 * are never touched, not even by undoing.
 */
const { values: args } = parseArgs({
  options: {
    apply: { type: "boolean", default: false },
    "keep-higher": { type: "boolean", default: false },
    since: { type: "string", default: "2026-12-19" },
    restore: { type: "string" },
  },
});

type AnswerBackup = Pick<
  typeof studentAnswers.$inferSelect,
  "id" | "isCorrect" | "score" | "rubricBreakdown"
>;
type AttemptBackup = { attemptId: number; score: string | null; answers: AnswerBackup[] };

async function restore(file: string) {
  const backup = JSON.parse(readFileSync(file, "utf8")) as AttemptBackup[];
  await db.transaction(async (trx) => {
    for (const { attemptId, score, answers } of backup) {
      const changed = await trx
        .select({ id: markChanges.answerId })
        .from(markChanges)
        .innerJoin(studentAnswers, eq(studentAnswers.id, markChanges.answerId))
        .where(eq(studentAnswers.attemptId, attemptId));
      const changedIds = new Set(changed.map(({ id }) => id));
      for (const { id, ...grade } of answers) {
        if (!changedIds.has(id)) await trx.update(studentAnswers).set(grade).where(eq(studentAnswers.id, id));
      }
      // The saved total does not know the teacher's marks.
      if (changedIds.size > 0) await recalculateAttemptScore(trx, attemptId);
      else await trx.update(assessmentAttempts).set({ score }).where(eq(assessmentAttempts.id, attemptId));
    }
  });
  console.log(`Restored ${backup.length} attempt(s) from ${file}.`);
}

async function regrade() {
  const since = new Date(args.since);
  if (Number.isNaN(since.getTime())) throw new Error(`Invalid --since date: ${args.since}`);

  // One transaction: either every correction is saved or none is.
  await db.transaction(async (trx) => {
    const rows = await trx
      .select({
        question: generatedQuestions,
        answer: studentAnswers,
        attemptScore: assessmentAttempts.score,
        studentId: assessmentAttempts.studentId,
        title: assessments.title,
      })
      .from(studentAnswers)
      .innerJoin(generatedQuestions, eq(studentAnswers.questionId, generatedQuestions.id))
      .innerJoin(assessmentAttempts, eq(studentAnswers.attemptId, assessmentAttempts.id))
      .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
      .where(eq(assessmentAttempts.status, "completed"))
      .orderBy(studentAnswers.attemptId, generatedQuestions.questionOrder)
      .for("update", { of: studentAnswers });

    const changed = await trx.selectDistinct({ id: markChanges.answerId }).from(markChanges);
    const changedIds = new Set(changed.map(({ id }) => id));
    const attempts = new Map<number, typeof rows>();
    for (const row of rows) {
      const list = attempts.get(row.answer.attemptId) ?? [];
      list.push(row);
      attempts.set(row.answer.attemptId, list);
    }

    const backup: AttemptBackup[] = [];
    const placeholderAttempts: number[] = [];
    let raised = 0;
    let lowered = 0;
    let needsAi = 0;

    for (const [attemptId, list] of attempts) {
      const first = list[0]!;
      if (list.some(({ question }) => isPlaceholderQuestion(question))) placeholderAttempts.push(attemptId);

      const corrections = list
        .filter(({ answer }) => !changedIds.has(answer.id))
        .map((row) => findCorrection(row, since))
        .filter((c): c is Correction => c !== null)
        .filter((c) => !(args["keep-higher"] && c.kind === "true_false" && c.score < c.oldScore));
      if (corrections.length === 0) continue;

      const trueFalse = corrections.filter((c) => c.kind === "true_false");
      const forAi = corrections.length - trueFalse.length;
      needsAi += forAi;

      const byAnswer = new Map(corrections.map((c) => [c.answerId, c]));
      const newTotal = Math.max(
        0,
        list.reduce((sum, { answer }) => {
          const c = byAnswer.get(answer.id);
          return sum + (c ? (c.kind === "true_false" ? c.score : 0) : Number(answer.score ?? 0));
        }, 0)
      );
      const oldTotal = Number(first.attemptScore ?? 0);
      if (newTotal > oldTotal) raised++;
      if (newTotal < oldTotal) lowered++;
      console.log(
        `Attempt ${attemptId} | student ${first.studentId} | "${first.title}" | ` +
          `${oldTotal} -> ${Number(newTotal.toFixed(2))} | True/False fixed: ${trueFalse.length}` +
          (forAi > 0 ? ` | awaiting AI: ${forAi} (score may rise)` : "")
      );

      if (!args.apply) continue;
      backup.push({
        attemptId,
        score: first.attemptScore,
        answers: list
          .filter(({ answer }) => byAnswer.has(answer.id))
          .map(({ answer: { id, isCorrect, score, rubricBreakdown } }) => ({
            id, isCorrect, score, rubricBreakdown,
          })),
      });
      for (const c of corrections) {
        await trx
          .update(studentAnswers)
          .set(
            c.kind === "true_false"
              ? { isCorrect: c.isCorrect, score: String(c.score) }
              : { isCorrect: null, score: null }
          )
          .where(eq(studentAnswers.id, c.answerId));
      }
      await recalculateAttemptScore(trx, attemptId);
    }

    console.log(
      `\nChecked ${attempts.size} attempt(s): ${raised} go up, ${lowered} go down, ` +
        `${needsAi} written answer(s) need AI grading.`
    );
    if (placeholderAttempts.length > 0) {
      console.log(
        `Not changed: ${placeholderAttempts.length} attempt(s) contain "generation failed" ` +
          `questions and need a teacher's decision: ${placeholderAttempts.join(", ")}`
      );
    }
    if (!args.apply) {
      console.log("Preview only. Nothing was changed.");
    } else if (backup.length > 0) {
      // Written before commit: if the backup cannot be saved, nothing changes.
      mkdirSync("logs", { recursive: true });
      const file = `logs/regrade-backup-${Date.now()}.json`;
      writeFileSync(file, JSON.stringify(backup));
      console.log(`Saving. To undo: npm run db:regrade -- --restore ${file}`);
    }
  });
  if (args.apply) console.log("Done.");
}

(args.restore ? restore(args.restore) : regrade())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Regrade failed; nothing was changed:", err);
    process.exit(1);
  });
