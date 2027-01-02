# Accessibility

Target: WCAG 2.2 AA. WCAG 3 is still a working draft (September 2026) and changes nothing yet; W3C advises meeting 2.2. Automated tools find only part of the problems, so always do the keyboard pass.

## New in WCAG 2.2 and easy to miss

| Criterion | What it means here |
|---|---|
| 2.4.11 Focus not obscured (AA) | Sticky headers, the exam bar and bottom bars never fully cover the focused element. Use `scroll-padding` or `scroll-mt-*` |
| 2.5.7 Dragging (AA) | Ordering and matching questions also work with taps or buttons. Arrow keys alone are not enough |
| 2.5.8 Target size (AA) | At least 24 by 24 CSS pixels, or enough space around. Ours is 44 |
| 3.2.6 Consistent help (A) | Help and contact stay in the same place on every page |
| 3.3.7 Redundant entry (A) | Never ask twice for what was given in the same process. Fill it in or offer it |
| 3.3.8 Accessible authentication (AA) | No puzzles or memory tests without another way. Password managers, paste and "show password" work |

Worth doing although AAA: a focus ring at least 2px thick with 3:1 contrast against the unfocused state (2.4.13).

## Structure

- One `<main>`, one `<h1>`, headings without skipped levels, and landmarks with names when there are several of a kind.
- Semantic elements first: `<button>`, `<a href>`, `<fieldset>` with `<legend>`, `<table>` with `<th scope>`, `<dialog>`, `<details>`. Use ARIA only for what HTML cannot say: wrong ARIA is worse than none.
- The order in the DOM is the order on screen. Never use a positive `tabIndex` or reorder with CSS `order` when it changes meaning.
- After client-side navigation, the page title changes and focus or an announcement tells people they are somewhere new.

## Keyboard

| Widget | Keys |
|---|---|
| Button, link, field | Tab to reach, Enter or Space to use |
| Radio group, tabs, menu | One Tab stop, arrow keys inside (mirrored in RTL), Home and End |
| Dialog | Focus moves in and stays in, Escape closes, focus returns |
| Combobox | Arrow keys move, Enter picks, Escape closes and keeps the text |
| Order or match | Buttons to move up and down, with the new position announced |

- Use `:focus-visible` for the ring. In Tailwind 4, hide the browser outline with `outline-hidden`, not `outline-none`: only the first keeps a visible outline in Windows high contrast mode, where rings made of `box-shadow` disappear. Always write it with `focus:` or `focus-visible:`, or that mode shows the outline all the time. `outline-none` stays right for what only code focuses, such as `MainLandmark`.
- Single-letter shortcuts can be turned off, and never fire while someone is typing.

## Screen readers

- Every control has a name that contains its visible text. Icon-only buttons get `aria-label`; icons beside text get `aria-hidden`.
- Repeated buttons say which item they belong to: "Edit Biology midterm", not "Edit" ten times.
- Announce results of an action politely (`role="status"`), and use `role="alert"` only for what must interrupt. The live region exists before its text changes.
- Errors: `aria-invalid` and a link from field to message. Use `aria-describedby` as well as or instead of `aria-errormessage`, which has weaker screen reader support.
- Images: `alt` says what the image is for; decorative ones get `alt=""`. Charts get a sentence with the finding and a table of values.
- Mark language changes with `lang`, or Urdu is read with an English voice.
- Formulas need a readable text form, not only their appearance.

## Settings people rely on

- 200% text zoom and 400% page zoom (320px wide) without loss or sideways scrolling. Never disable zoom.
- `prefers-reduced-motion`, `prefers-contrast`, `forced-colors`. In forced colors, backgrounds and shadows vanish: selected and focused states need a border or outline.
- Time limits: see "Timed exams" in `ai-and-exams.md`.

## Thinking and memory

- Show choices instead of making people remember them. Keep instructions visible while they are needed.
- One task per step, clear names, no surprise changes when a field gets focus or a value.
- Nothing flashes more than three times a second. No sound or video starts on its own.
