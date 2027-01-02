import { ASSESSMENT_LIMITS as LIMITS, LONG_ANSWER_RELEASES } from "../../../../config/assessmentRules.js";
import { getLoadedSettings } from "../../../../lib/publicSettings.js";
import { makeBlockEntry, makeLinkEntry, settleNumber } from "./assessmentFormValues.js";
import { parseLocalTime, toApiTime, toLocalTime } from "./assessmentSchedule.js";
import { getPenalty } from "../../../../utils/markingRules.js";
import { computeAssessmentSummary } from "./assessmentSummary.js";
import { getTypeMeta } from "./questionBlockTypes.js";
import { makeContent, toContentPayload, withPassagePlaces } from "./passages.js";

/**
 * The whole assessment form as one value: `{ formState, linkEntries, questionBlocks, passages, appliedTemplate }`,
 * and how it becomes a request, a draft or a filled-in template. No React here.
 */

export const getDefaultAttempts = () => getLoadedSettings().exams.attempts;

const NO_SCHEDULE = { opensAt: "", closesAt: "", endsAtClose: true };

const toRelease = (value) => LONG_ANSWER_RELEASES.find((release) => release.value === value)?.value ?? LONG_ANSWER_RELEASES[0].value;

/**
 * What the form holds before anything is filled in. `audience` is "private", the id of an
 * institute as text, or null while the instructor has not chosen. Only new assessments have one.
 */
export const createEmptyValues = () => ({
  formState: { title: "", prompt: "", maxAttempts: getDefaultAttempts(), ...NO_SCHEDULE, longAnswerRelease: toRelease(), audience: null },
  linkEntries: [makeLinkEntry()],
  ...makeContent(),
  appliedTemplate: null,
});

const toRows = (list, makeRow, emptyRow) => (Array.isArray(list) && list.length > 0 ? list.map(makeRow) : [emptyRow()]);

/** So that a copy does not replace the block that it was made from. */
const withoutId = (block) => ({ ...block, id: undefined });

/** The form's values from an assessment of the API. */
export function fromAssessment(assessment) {
  return {
    formState: {
      title: assessment.title || "",
      prompt: assessment.prompt || "",
      maxAttempts: Number(assessment.max_attempts) || 1,
      opensAt: toLocalTime(assessment.opens_at),
      closesAt: toLocalTime(assessment.closes_at),
      endsAtClose: assessment.ends_at_close !== false,
      longAnswerRelease: toRelease(assessment.long_answer_release),
    },
    linkEntries: toRows(assessment.external_links, (url) => makeLinkEntry(url), makeLinkEntry),
    ...makeContent(assessment.question_blocks, assessment.passages),
    appliedTemplate: null,
  };
}

/** The cleaned-up values to validate and send. */
export function toSubmission({ formState, linkEntries, questionBlocks, passages }) {
  return {
    title: formState.title.trim(),
    prompt: formState.prompt.trim(),
    language: "en",
    maxAttempts: settleNumber(formState.maxAttempts, getDefaultAttempts()),
    opensAt: toApiTime(formState.opensAt),
    closesAt: toApiTime(formState.closesAt),
    endsAtClose: formState.endsAtClose !== false,
    longAnswerRelease: toRelease(formState.longAnswerRelease),
    externalLinks: linkEntries.map((link) => link.url.trim()).filter(Boolean),
    ...toContentPayload({ questionBlocks, passages }),
  };
}

/** What the teacher of an assigned subject may send. A manager decides the title, attempts and times. */
export const toAssignedSubmission = ({ prompt, language, longAnswerRelease, externalLinks, questionBlocks, passages, revision }) => ({
  prompt,
  language,
  longAnswerRelease,
  externalLinks,
  questionBlocks,
  passages,
  ...(revision !== undefined && { revision }),
});

/** What a draft keeps: the raw fields, without the ids that only this page uses. */
export function toDraftContent({ formState, linkEntries, questionBlocks, passages = [], appliedTemplate }) {
  return {
    formState,
    links: linkEntries.map((link) => link.url).filter((url) => url.trim()),
    questionBlocks: withPassagePlaces(questionBlocks, passages).map((block) => ({ ...block, id: undefined })),
    passages: passages.map((passage) => ({ ...passage, id: undefined })),
    appliedTemplate,
  };
}

/** The form's values from a stored draft, which may be incomplete or from an older version. */
export function fromDraftContent(content) {
  const { formState, links, questionBlocks, passages, appliedTemplate } = content ?? {};
  return {
    formState: {
      title: String(formState?.title || ""),
      prompt: String(formState?.prompt || ""),
      maxAttempts: formState?.maxAttempts ?? getDefaultAttempts(),
      opensAt: parseLocalTime(formState?.opensAt) ? formState.opensAt : "",
      closesAt: parseLocalTime(formState?.closesAt) ? formState.closesAt : "",
      endsAtClose: formState?.endsAtClose !== false,
      longAnswerRelease: toRelease(formState?.longAnswerRelease),
      audience: formState?.audience ? String(formState.audience) : null,
    },
    linkEntries: toRows(links, (url) => makeLinkEntry(url), makeLinkEntry).slice(0, LIMITS.MAX_LINKS),
    ...makeContent(Array.isArray(questionBlocks) ? questionBlocks.map(withoutId) : [], passages),
    // The database returns keys in its own order, and drafts are compared as text.
    appliedTemplate: appliedTemplate
      ? { id: appliedTemplate.id, prompt: appliedTemplate.prompt, maxAttempts: appliedTemplate.maxAttempts }
      : null,
  };
}

/** Whether the form differs from an empty one, so that it is worth keeping. */
export const isWorthKeeping = (values) =>
  JSON.stringify(toDraftContent(values)) !== JSON.stringify(toDraftContent(createEmptyValues()));

/**
 * The figures of a template as they will be once it is applied: what its blocks leave out is filled in.
 * `penalties` says what a wrong answer costs, once for each type and amount that has a cost.
 */
export function summarizeTemplate(blocks) {
  const entries = blocks.map((block) => makeBlockEntry(block));
  const penalties = entries
    .filter((block) => getPenalty(block) > 0)
    .map((block) => `-${getPenalty(block)} per wrong ${getTypeMeta(block.questionType).shortLabel}`);
  return { ...computeAssessmentSummary({}, entries), penalties: [...new Set(penalties)] };
}

/** What a template changed away from the question blocks, where it is not seen, as sentences that start with a space. */
export function describeTemplateChanges(before, after, { prompt }) {
  const keptOwn = prompt && after.prompt !== prompt;
  const changes = [
    after.prompt !== before.prompt && (after.prompt ? "filled in the AI instructions" : "cleared the AI instructions"),
    Number(after.maxAttempts) !== Number(before.maxAttempts) && `set the number of attempts to ${after.maxAttempts}`,
  ].filter(Boolean);
  return [
    changes.length > 0 && ` It also ${changes.join(" and ")}.`,
    keptOwn && " Your own instructions for the exam were kept.",
  ]
    .filter(Boolean)
    .join("");
}

/**
 * The form after choosing a template, which is `{ id, prompt, maxAttempts, blocks, passages }`.
 * Its blocks and passages replace the current ones. Its instructions and attempts replace only
 * what is empty or came from the last template, never what the instructor wrote.
 */
export function applyTemplate(values, { id, prompt, maxAttempts, blocks, passages }) {
  const { formState, appliedTemplate: last } = values;
  const isPromptFree = !formState.prompt.trim() || formState.prompt === last?.prompt;
  const areAttemptsFree = Number(formState.maxAttempts) === (last?.maxAttempts ?? getDefaultAttempts());
  return {
    ...values,
    formState: {
      ...formState,
      prompt: isPromptFree ? prompt : formState.prompt,
      maxAttempts: areAttemptsFree ? maxAttempts : formState.maxAttempts,
    },
    ...makeContent(blocks.map(withoutId), passages),
    appliedTemplate: { id, prompt, maxAttempts },
  };
}
