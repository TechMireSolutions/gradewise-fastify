# Right-to-left and mixed-language text

## Direction

- Put `lang` and `dir` on the element whose language it is. An Urdu exam inside an English interface sets them on the exam, not on the page.
- Use logical utilities only: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `rounded-s-`. Flex and grid follow `dir` by themselves.
- `translate-x-*` and `slide-in-from-right` do not follow it. Use `rtl:` variants for them.
- Arrow keys mean what is seen: in RTL, Left goes forward. `moveFocusWithArrows` exists for this.
- Mirror icons that point along the reading direction (back, next, chevron, send, undo). Do not mirror a clock, tick, search glass, media controls, logos or anything with letters.
- Progress bars and steps fill from the right. Charts with a time axis usually stay left to right; follow what the textbook does.

## Mixed text

- Wrap names, titles, emails, codes and other unknown text in `<bdi>`, or brackets and full stops jump to the wrong side.
- Maths, chemical formulas, code, URLs, phone numbers and signed numbers are left to right: `dir="ltr"` on an inline element.
- Text boxes that take any language use `dir="auto"`. Email and URL boxes stay `dir="ltr"`.
- Use one kind of digits per screen and accept all kinds as input.

## Type

- Nastaliq is tall and slopes down. It needs about 16px at least and a line height above 2. Use `examText` and its variants, which do this. Check that the tops and tails are not cut in buttons, chips and one-line boxes.
- Letter spacing is always 0 in joined scripts: tracking breaks the words. There are no capitals and no italics, so make emphasis with weight, size or color.
- `truncate` and `line-clamp-*` often cut Nastaliq. Prefer wrapping.
- Quran and Hadith text is never restyled, cut with an ellipsis or broken inside a word.

## Check with

A long Urdu question with an English term and a number in it, a formula inside Urdu text, choices of very different lengths, and a name in Latin letters inside an Urdu sentence. Look at 375px.
