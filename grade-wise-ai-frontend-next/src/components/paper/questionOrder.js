import { isAboutPassage } from "./paperPassages.js";

let lastId = 0;

/** Gives questions an id that stays with them while they are moved and edited. It is never sent or saved. */
export const withIds = (questions) =>
  questions.map((question) => (question.id ? question : { ...question, id: `q${++lastId}` }));

/** Whether two questions are printed in one section: of the same type, or about the same passage. */
const areTogether = (a, b) =>
  (a.passage ?? null) === (b.passage ?? null) && (isAboutPassage(a) || a.questionType === b.questionType);

/** Where the nearest question of the same section is, before (-1) or after (1) this one, or -1. */
export function findNeighbour(questions, index, direction) {
  for (let i = index + direction; i >= 0 && i < questions.length; i += direction) {
    if (areTogether(questions[i], questions[index])) return i;
  }
  return -1;
}

/** Moves a question one place within its section. Sections themselves have a fixed order on paper. */
export function moveQuestion(questions, index, direction) {
  const target = findNeighbour(questions, index, direction);
  if (target < 0) return questions;
  const moved = [...questions];
  [moved[index], moved[target]] = [questions[target], questions[index]];
  return moved;
}

export const insertQuestion = (questions, index, question) => [
  ...questions.slice(0, index),
  question,
  ...questions.slice(index),
];
