import type { PurposeType } from "./constants.js";

/**
 * Limits for AI calls, so a provider that stops responding cannot hang an exam.
 * `call` caps one attempt. `giveUpAfter` stops trying further providers once
 * that much time has passed; quick failures still rotate through all of them.
 */
export const AI_TIMEOUTS_MS: Record<PurposeType, { call: number; giveUpAfter: number }> = {
  text: { call: 120_000, giveUpAfter: 150_000 },
  pdf: { call: 120_000, giveUpAfter: 150_000 },
  // Students wait on this one, and ungraded answers are retried later anyway.
  grading: { call: 60_000, giveUpAfter: 60_000 },
};

export const AI_KEY_TEST_TIMEOUT_MS = 20_000;
