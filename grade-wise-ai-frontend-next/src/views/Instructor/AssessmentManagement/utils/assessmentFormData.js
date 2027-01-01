import { ASSESSMENT_LIMITS as LIMITS, LONG_ANSWER_RELEASES } from "../../../../config/assessmentRules.js";
import { getLoadedSettings } from "../../../../lib/publicSettings.js";
import { makeBlockEntry, makeLinkEntry, settleNumber, toBlockPayload } from "./assessmentFormValues.js";
import { parseLocalTime, toApiTime, toLocalTime } from "./assessmentSchedule.js";
import { createBlockForType } from "./questionBlockTypes.js";

/**
 * The whole assessment form as one value: `{ formState, linkEntries, questionBlocks, appliedTemplate }`,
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
  questionBlocks: [createBlockForType()],
  appliedTemplate: null,
});

const toRows = (list, makeRow, emptyRow) => (Array.isArray(list) && list.length > 0 ? list.map(makeRow) : [emptyRow()]);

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
    questionBlocks: toRows(assessment.question_blocks, makeBlockEntry, createBlockForType),
    appliedTemplate: null,
  };
}

/** The cleaned-up values to validate and send. */
export function toSubmission({ formState, linkEntries, questionBlocks }) {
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
    questionBlocks: questionBlocks.map(toBlockPayload),
  };
}

/** What the teacher of an assigned subject may send. A manager decides the title, attempts and times. */
export const toAssignedSubmission = ({ prompt, language, longAnswerRelease, externalLinks, questionBlocks, revision }) => ({
  prompt,
  language,
  longAnswerRelease,
  externalLinks,
  questionBlocks,
  ...(revision !== undefined && { revision }),
});

/** What a draft keeps: the raw fields, without the ids that only this page uses. */
export function toDraftContent({ formState, linkEntries, questionBlocks, appliedTemplate }) {
  return {
    formState,
    links: linkEntries.map((link) => link.url).filter((url) => url.trim()),
    questionBlocks: questionBlocks.map((block) => ({ ...block, id: undefined })),
    appliedTemplate,
  };
}

/** The form's values from a stored draft, which may be incomplete or from an older version. */
export function fromDraftContent(content) {
  const { formState, links, questionBlocks, appliedTemplate } = content ?? {};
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
    questionBlocks: toRows(questionBlocks, (block) => makeBlockEntry({ ...block, id: undefined }), createBlockForType).slice(0, LIMITS.MAX_BLOCKS),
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
 * The form after choosing a template, which is `{ id, prompt, maxAttempts, blocks }`.
 * Its blocks replace the current ones. Its instructions and attempts replace only
 * what is empty or came from the last template, never what the instructor wrote.
 */
export function applyTemplate(values, { id, prompt, maxAttempts, blocks }) {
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
    questionBlocks: blocks.map((block) => makeBlockEntry({ ...block, id: undefined })),
    appliedTemplate: { id, prompt, maxAttempts },
  };
}
