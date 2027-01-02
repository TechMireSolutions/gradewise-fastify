# AI features and timed exams

Business rules are in `.claude/rules/domain_rules.md` and win over this file.

## AI features

**Before**
- Say what the AI does, what it works from and what it may get wrong, where the decision is made. One plain sentence, no sparkles or "magic".
- Show cost, time and limits before starting if they matter.
- Prefer buttons, fields and examples to an empty prompt box. People should not need to learn prompting.

**During**
- Stream text when people read it as it comes. When only the finished result is useful, show real steps instead ("Reading 3 links", "Writing question 4 of 20").
- Long work continues in the background: let people leave, and show the result where they will look for it. Offer Stop and keep what is finished.
- Keep the layout still while text arrives. Do not pull the scroll position away from someone reading. Screen readers get the finished text, not each word.

**After**
- Mark what was written or graded by AI, and keep the mark after saving. Show the source beside the claim: the page, the link, the sentence in the student's answer.
- Say how sure it is in words that lead to an action ("Check this one: the answer was hard to read"), not as a percentage with false precision.
- Everything can be edited, written again one item at a time, and taken back. Writing one item again never overwrites edits made to the others.
- AI proposes, a person decides, for anything that affects a grade or reaches a student. Accepting everything must not be easier than checking: bring the doubtful ones to the top.

**When it fails**
- Say which part failed and what was kept. Offer a retry and the way by hand. Never show a placeholder as if it were real content.
- Make it easy to report a wrong question or grade, and say what happens next.

## Timed exams

The student may be anxious, on a small screen and on a poor connection. Calm and certainty come before style.

- **Before the start:** time limit, number of questions, attempts left, what happens when time runs out or the connection drops. The clock starts only when they press Start, never while questions are being prepared.
- **Time:** always visible, never the loudest thing. No pulsing and no red until little is left. Announce a few marks only, not every second. Show the remaining time from the server's count.
- **Extra time:** WCAG 2.2.1 allows a fixed limit when it is essential to the test, but students with an approved need must be able to get more. Set it per student by the instructor, and show the student the time they have.
- **Saving:** save each answer as it changes and show it quietly ("Saved", "Saved on this device, waiting for connection"). Never block typing to save. After a refresh, return to the same question with the answers in place.
- **Moving around:** a question overview shows answered, unanswered and flagged by shape or text as well as color. Free movement unless the rules forbid it.
- **Answering:** the whole choice is the target, not only the circle. Instructions and passage stay reachable next to the question: side by side on wide screens, one tap away on phones.
- **Handing in:** say how many are unanswered and link to them. Confirm once. Afterwards show clear proof that it arrived, with the time.
- **Time is up:** hand in what is there by itself and say so. No scolding.
- **Nothing else:** no navigation that leaves the exam by accident, no promotions, no toasts about other matters.
- Measures against cheating must not break screen readers, zoom, copying one's own text or the keyboard.

## Results

- Lead with what the student most wants: the score and what it means. Then what to do next, then the details.
- For each question: their answer, the right answer and why, in this order and side by side where there is room. Explain the mistake, not only the correct choice.
- Right and wrong use an icon and a word, not only green and red. Comparisons with the class are careful and never public.
- Say when a grade comes from AI, when a teacher has checked it, and how to ask for another look.

## Instructor tools

- Design for the fortieth exam as well as the first: remembered defaults, duplicate, keyboard, bulk actions.
- Show what students will see, as a preview of the real screen.
- Before publishing, list what will happen and for how many students. Say what can still be changed later.
- Grading: question and answer and mark in one view, next and previous by keyboard, progress visible, nothing lost on leaving.
