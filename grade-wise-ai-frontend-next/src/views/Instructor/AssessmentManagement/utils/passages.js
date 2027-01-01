import { ASSESSMENT_LIMITS } from "../../../../config/assessmentRules.js";
import { PASSAGE_LIMITS as LIMITS, findPassageSource } from "../../../../config/passages.js";
import { getLinkError } from "../../../../utils/sourceLinks.js";
import { makeBlockEntry, settleNumber, toBlockPayload } from "./assessmentFormValues.js";
import { createBlockForType } from "./questionBlockTypes.js";
import { createUniqueId } from "./uniqueId.js";

/**
 * The passages of the form, and which blocks are about them. In the form a block's `passage` is the
 * id of its passage, so that passages can move. The API and drafts use its place in the list.
 * No React here.
 */

/** A passage from a draft, a template or the API. */
export function makePassageEntry(raw = {}) {
  return {
    id: createUniqueId("passage"),
    source: findPassageSource(raw.source).value,
    title: String(raw.title ?? ""),
    text: String(raw.text ?? ""),
    instructions: String(raw.instructions ?? ""),
    length: raw.length ?? LIMITS.DEFAULT_LENGTH,
    pageFrom: raw.pageFrom ?? raw.page_from ?? "",
    pageTo: raw.pageTo ?? raw.page_to ?? "",
  };
}

/** Blocks without a passage first, then those of each passage together: the order of the exam. */
export function arrangeBlocks(blocks, passages) {
  const place = ({ passage }) => passages.findIndex(({ id }) => id === passage);
  return blocks.toSorted((a, b) => place(a) - place(b));
}

/** The blocks and passages of an assessment, a template or a draft as the form keeps them. */
export function makeContent(rawBlocks, rawPassages) {
  const passages = (Array.isArray(rawPassages) ? rawPassages : []).slice(0, LIMITS.MAX_PASSAGES).map(makePassageEntry);
  const given = Array.isArray(rawBlocks) ? rawBlocks.slice(0, ASSESSMENT_LIMITS.MAX_BLOCKS) : [];
  const blocks = given.map((raw) => ({ ...makeBlockEntry(raw), passage: passages[raw.passage]?.id ?? null }));
  return { passages, questionBlocks: arrangeBlocks(blocks.length > 0 ? blocks : [createBlockForType()], passages) };
}

/** The blocks with the place of their passage, or nothing, in `passage`. */
export const withPassagePlaces = (blocks, passages) =>
  blocks.map((block) => {
    const place = passages.findIndex(({ id }) => id === block.passage);
    return { ...block, passage: place < 0 ? undefined : place };
  });

/** The list for each passage, and first the one without any. Each block keeps its index in the whole form. */
export function groupBlocks(blocks, passages) {
  const indexed = blocks.map((block, index) => ({ block, index }));
  const ofPassage = (id) => indexed.filter(({ block }) => (block.passage ?? null) === id);
  return { plain: ofPassage(null), groups: passages.map((passage) => ({ passage, blocks: ofPassage(passage.id) })) };
}

/** The passage after leaving one of its fields: a blank length gets its usual value. */
export function settlePassageField(passage, field) {
  if (field === "length") return { ...passage, length: settleNumber(passage.length, LIMITS.DEFAULT_LENGTH) };
  if (field === "pageFrom" || field === "pageTo") return { ...passage, [field]: settleNumber(passage[field], "") };
  return passage;
}

/** Only what belongs to its source. What was typed for another one stays in the form. */
export function toPassagePayload({ source, title, text, instructions, length, pageFrom, pageTo }) {
  const common = { source, title: title.trim() || null };
  if (source === "pasted") return { ...common, text: text.trim() };
  return {
    ...common,
    ...(source === "ai" && { instructions: instructions.trim() || null }),
    length: settleNumber(length, LIMITS.DEFAULT_LENGTH),
    pageFrom: settleNumber(pageFrom, "") || null,
    pageTo: settleNumber(pageTo, "") || null,
  };
}

/** `{ questionBlocks, passages }` as the API expects them. */
export const toContentPayload = ({ questionBlocks, passages = [] }) => ({
  questionBlocks: withPassagePlaces(questionBlocks, passages).map((block) => ({
    ...toBlockPayload(block),
    ...(block.passage !== undefined && { passage: block.passage }),
  })),
  passages: passages.map(toPassagePayload),
});

const isBlank = (value) => value === "" || value === null || value === undefined;
const isWhole = (value, min, max) => !isBlank(value) && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
const hasLink = ({ externalLinks = [] }) => externalLinks.some((url) => String(url ?? "").trim() && !getLinkError(url));

/** What is wrong with one passage, by the first part of the field's id. */
export function getPassageErrors(passage, formData = {}) {
  const errors = {};
  if (passage.source === "excerpt" && !hasLink(formData)) errors.passageSource = "Add a link above to take the text from, or choose another source.";
  if (passage.title.length > LIMITS.MAX_TITLE) errors.passageTitle = `The title cannot exceed ${LIMITS.MAX_TITLE} characters.`;
  if (passage.source === "pasted") {
    if (!passage.text.trim()) errors.passageText = "Paste the text that students read.";
    else if (passage.text.length > LIMITS.MAX_TEXT) errors.passageText = `The text cannot exceed ${LIMITS.MAX_TEXT.toLocaleString("en")} characters.`;
    return errors;
  }
  if (passage.source === "ai") {
    const isGuided = passage.instructions.trim() || String(formData.prompt ?? "").trim() || hasLink(formData);
    if (!isGuided) errors.passageInstructions = "Tell the AI what to write about, or add instructions or a link for the whole exam.";
    else if (passage.instructions.length > LIMITS.MAX_INSTRUCTIONS) {
      errors.passageInstructions = `Instructions cannot exceed ${LIMITS.MAX_INSTRUCTIONS} characters.`;
    }
  }
  if (!isWhole(passage.length, LIMITS.MIN_LENGTH, LIMITS.MAX_LENGTH)) {
    errors.passageLength = `Enter a whole number from ${LIMITS.MIN_LENGTH} to ${LIMITS.MAX_LENGTH}.`;
  }
  const { MAX_PAGE } = ASSESSMENT_LIMITS;
  for (const [field, name] of [["pageFrom", "passagePageFrom"], ["pageTo", "passagePageTo"]]) {
    if (!isBlank(passage[field]) && !isWhole(passage[field], 1, MAX_PAGE)) errors[name] = `Enter a whole number from 1 to ${MAX_PAGE}.`;
  }
  if (!errors.passagePageTo && passage.pageFrom && passage.pageTo && Number(passage.pageFrom) > Number(passage.pageTo)) {
    errors.passagePageTo = "The last page cannot come before the first page.";
  }
  return errors;
}

/** "Passage 2: The River", or without a title only the number. */
export const namePassage = (passage, index) => `Passage ${index + 1}${passage?.title?.trim() ? `: ${passage.title.trim()}` : ""}`;
