/**
 * Which long answers wait for a teacher, as SQL. Everything is calculated when it is asked for, so a
 * change of the assessment's setting counts at once, also for exams that were handed in before.
 * The tables are named in full for the reason given in `shared.ts`.
 */
import { sql } from "drizzle-orm";

/** A long answer that nobody has looked at. An empty one has nothing to look at. Only long answers have a word limit. */
const isUnreviewed = sql`generated_questions.word_limit is not null
  and student_answers.reviewed_at is null and student_answers.student_answer ~ '[^[:space:]]'`;

/**
 * For the teacher's list, in a query with all four tables: every long answer when students wait for
 * the teacher, and otherwise only those that the AI was not sure of.
 */
export const isToReview = sql<boolean>`(${isUnreviewed}
  and (assessments.long_answer_release = 'after_review' or student_answers.needs_review)
  and assessment_attempts.status = 'completed' and not assessment_attempts.is_staff)`;

/** Whether an attempt has a long answer whose mark the student may not see yet. */
export const isAwaitingReview = sql<boolean>`(not assessment_attempts.is_staff and exists (
  select 1 from student_answers
  inner join generated_questions on generated_questions.id = student_answers.question_id
  inner join assessments on assessments.id = assessment_attempts.assessment_id
  where student_answers.attempt_id = assessment_attempts.id
    and assessments.long_answer_release = 'after_review' and ${isUnreviewed}))`;

/** Whether the score of an attempt is not final: an answer is not marked yet, or awaits the teacher. */
export const hasOpenMarks = sql<boolean>`(exists (select 1 from student_answers
  where student_answers.attempt_id = assessment_attempts.id and student_answers.is_correct is null)
  or ${isAwaitingReview})`;
