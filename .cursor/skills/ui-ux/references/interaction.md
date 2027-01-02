# Interaction

## Forms

- Ask only for what is needed now. Give defaults that are right for most people. Put rare settings behind a labelled disclosure that shows its current values when closed.
- The label is above the field, with help between label and field or directly below it. Mark the optional fields if most are required, and the reverse.
- Validate when a field is left, not while it is typed. Once it shows an error, check on each keystroke so that the error disappears at once.
- An error says what to do: "Enter a time after 14:00", not "Invalid value". It sits at the field and is tied to it. On submit, move focus to the first error. Long forms also get a summary with links.
- Keep the submit button enabled and explain what is missing when it is pressed. While sending, show it as busy and block a second send.
- Set the right `type`, `inputMode`, `autocomplete` and `enterKeyHint`. Inputs are 16px on phones, or iOS zooms in.
- Allow pasting everywhere, above all in password and code fields. Accept spaces, dashes and Urdu or Arabic digits, and tidy them yourself.
- Long forms: save drafts, show what is saved, and warn before leaving with unsaved changes.
- Choose the control by the number of options: 2 to 5 as radio buttons or cards, 6 to 15 as a select, more with search. A switch takes effect at once; a checkbox waits for Save.

## Feedback

| Kind of message | Where |
|---|---|
| About one field | At the field |
| About this section or page | Inline, at the top of that section; it stays |
| A small success that needs nothing | Toast, about 5 seconds; longer with an action, and it pauses on hover and focus |
| An error that needs action | Inline or a dialog, never only a toast |
| Must be decided before going on | Dialog |

- Update optimistically when failure is rare and can be taken back. If it fails, put the old value back and say so. Never do this for publishing, submitting an exam, grading or payment.
- Progress: under 300ms show nothing, up to 10 seconds a skeleton or busy button, longer real steps or a count ("Reading page 12 of 40"). Never invent a percentage.

## Dialogs, menus and popovers

- Use a dialog only for a short, separate task or a decision. Long work gets a page with its own URL. Never open a dialog from a dialog.
- Title: the question or the task. Buttons: the verb ("Delete exam") and "Cancel". The safe choice gets focus when the other one destroys something.
- Escape and the Back button close it, focus returns to the control that opened it, and the page behind does not scroll.
- Do not close on an outside click while it holds unsaved input.
- Tooltips only name or clarify. Nothing essential lives there, because touch has no hover.

## Navigation

- People can always tell where they are, how to go back and what else is here. The current item is marked with more than color (`aria-current="page"`).
- Links go somewhere, buttons do something. Links open in the same tab and work with Ctrl or Cmd click.
- Filters, tabs, search and page number belong in the URL, so Back, refresh and sharing work. Restore the scroll position on Back.
- At most 5 items in a bottom bar, each with an icon and a label.

## Tables and lists

- On phones, show each row as a short card with the two or three facts that matter, or scroll the table inside its box with the first column fixed.
- Row actions: the main one visible, the rest in a menu. Never only on hover.
- Say how many results there are and which filters are on, with one control to clear them.
- Bulk actions show how many are selected and whether that includes other pages.

## Motion

- Use it to show where something came from, what changed, or that a press registered. Nothing else moves.
- 100 to 150ms for presses and hover, 150 to 250ms for menus and dialogs, up to 300ms for larger moves. Leaving is faster than entering. Ease out on entry.
- Animate `transform` and `opacity` only. Never `transition-all`. An animation must never delay input.
- With reduced motion, replace movement by a fade or nothing. Anything moving for more than 5 seconds needs a way to pause it.

## Wording

- Use plain words, the person's own terms and active voice. Put the important word first. One idea per sentence.
- Name the same thing the same way everywhere. "Exam" does not become "assessment", "test" and "paper" on the same screen.
- Buttons are a verb and an object. Link text makes sense on its own, never "click here".
- Say what is true and how long it takes. No jokes in errors, no blame, no exclamation marks.
- Text grows by 30% or more in translation and Urdu needs more height, so never fix the width or height of a label.
- Format dates, numbers and durations with `Intl` and name the time zone when people may be in different ones.
