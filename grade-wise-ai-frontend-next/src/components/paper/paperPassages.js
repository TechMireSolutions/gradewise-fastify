/**
 * The passages of a paper: `[{ title, text }]`. A question about one has its place in this list as
 * `passage`. No React here.
 */

export const isAboutPassage = ({ passage }) => passage !== null && passage !== undefined;

/** As the preview or a saved paper has them. Where the AI wrote no text, the teacher can write it. */
export const normalizePassages = (passages) =>
  (passages ?? []).map((passage) => ({ title: passage?.title ?? "", text: passage?.text ?? "" }));

/** The questions without a passage, then those about each passage, all with their place on the whole list. */
export function groupQuestions(questions, passages) {
  const indexed = questions.map((question, index) => ({ question, index }));
  return [
    { place: null, items: indexed.filter(({ question }) => !isAboutPassage(question)) },
    ...passages.map((passage, place) => ({ place, passage, items: indexed.filter(({ question }) => question.passage === place) })),
  ];
}

/** Where a new question goes: after the others about the same passage, or after the others without one. */
export const getEndOfGroup = (questions, place) => questions.findLastIndex((question) => (question.passage ?? null) === place) + 1;

/** The places of the passages that questions are about, but that have no text yet. */
export const getEmptyPassages = (questions, passages) =>
  passages.flatMap(({ text }, place) => (!text.trim() && questions.some((question) => question.passage === place) ? [place] : []));

/** Only the passages with questions, and the questions with the new places of their passages. */
export function toPrintedPassages(questions, passages) {
  const used = passages.map((_, place) => place).filter((place) => questions.some((question) => question.passage === place));
  return {
    questions: questions.map((question) => (isAboutPassage(question) ? { ...question, passage: used.indexOf(question.passage) } : question)),
    passages: used.map((place) => ({ title: passages[place].title.trim() || null, text: passages[place].text.trim() })),
  };
}
