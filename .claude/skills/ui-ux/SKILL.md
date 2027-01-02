---
name: ui-ux
description: "Design, build, polish and review user interfaces to 2026 standards: layout, type, color, states, forms, motion, WCAG 2.2 accessibility, RTL and Urdu, AI features, timed exams, modern CSS and responsiveness. Use when adding or redesigning a screen or component, when a UI looks generic or AI-made, or when asked to review UX, usability, accessibility or mobile layout. For where code goes in Gradewise, use gradewise-frontend as well."
---

# UI/UX

In `grade-wise-ai-frontend-next/`, `.claude/rules/frontend_rules.md` wins over this skill. The look is settled there (an exam paper: plain surfaces, ink blue, one red margin line), so improve within it: no new palette, font, component library or CSS classes.

## How to work

1. **Name the job.** In one sentence: who is on this screen, what they came to do, and what they must not get wrong. Students are often on a cheap phone, under time pressure. Instructors repeat the same task many times.
2. **Look before changing.** Open the real screen at 375px and 1280px. Note what already works and keep it.
3. **Settle structure first.** One main action, content in the order people need it, everything else quieter. Styling cannot fix a wrong order.
4. **List every state** before writing code (table below).
5. **Build** from existing primitives and tokens. Prefer a native element to a custom widget.
6. **Check** with the two scripts, then by eye. See `references/review.md`.

Keep features, content and wording the user did not ask to change. If a change removes something or moves it out of sight, say so.

## States every screen needs

| State | Good | Poor |
|---|---|---|
| Loading | Nothing under about 300ms, then a skeleton with the final layout. Over 10 seconds: say what is happening and let people leave | A full-page spinner; content that jumps |
| Empty | Why it is empty and the one action that fills it | "No data" |
| Error | What happened, what was kept, how to go on | "Something went wrong" with no way forward |
| Partial | Show what loaded and mark what did not | Hiding everything for one failed part |
| Offline or slow | Keep the input, retry, show whether it is saved | Losing typed text |
| Too much | Long names, 200 rows, a 400-word answer, Urdu text | Designed only for tidy sample data |
| Not allowed | Say who can do it, or leave the action out | A disabled button with no reason |
| Done | Show the result where the person is looking | Only a toast that vanishes |

## Rules that always hold

1. Meet WCAG 2.2 AA. It is the floor, not a later phase.
2. Everything works by keyboard, by touch and at 200% zoom. Nothing depends on hover, dragging or color alone.
3. Text contrast is at least 4.5:1, and 3:1 for large text, control borders that matter, icons and focus rings, in both themes.
4. Touch targets are 44px here. 24px is the legal minimum, not the goal.
5. Every field has a visible label. A placeholder is not a label.
6. Every action answers within 100ms, even if only with a pressed or busy state.
7. Prefer undo to a confirmation. Confirm only what cannot be undone, naming the thing and its effect.
8. Never lose what someone typed: not on an error, a refresh, a timeout or a lost connection.
9. One primary button per view. Its label says what happens: "Publish exam", not "Submit" or "OK".
10. Motion explains a change or is left out, and reduced motion is respected.
11. No dark patterns: no hidden costs, guilt wording, pre-ticked consent or exits that are hard to find.
12. AI output is labelled, can be checked and can be corrected by a person.

## Open only what you need

| Working on | File in `references/` |
|---|---|
| Hierarchy, spacing, type, color, dark mode, making it look designed | `visual-design.md` |
| Forms, feedback, dialogs, navigation, tables, motion, wording | `interaction.md` |
| Keyboard, screen readers, focus, zoom, WCAG 2.2 | `accessibility.md` |
| Urdu, Arabic, Persian, mixed-direction text | `rtl-languages.md` |
| AI writing, grading and explanations; timed exams; results | `ai-and-exams.md` |
| Which new CSS and HTML features are safe; speed | `modern-platform.md` |
| Reviewing a screen; running the checks; reporting | `review.md` |

Charts: use the `dataviz` skill if it is available. In Gradewise, use `ProgressChart` and the `series-*` colors.
