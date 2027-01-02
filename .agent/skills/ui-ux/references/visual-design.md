# Visual design

## Hierarchy

- Squint at the screen: the first thing you notice should be the thing people came for. If three things compete, two are too loud.
- Create emphasis in this order: position, space, size, weight, then color. Make neighbors quieter before making one thing louder.
- Group with space first, a line second, a box last. A card inside a card is almost always one box too many.
- Use cards for separate objects that people open or act on, not to decorate every section. A list of similar items is a list or a table.
- Dashboards start with what needs attention now, not with totals nobody acts on.

## Space and layout

- Use the Tailwind scale only (4px steps). The gap inside a group is clearly smaller than the gap between groups, by about half.
- Line up edges. Most screens that look untidy have four left edges where two would do.
- Reading text: 45 to 75 characters per line (`max-w-prose`). Forms: one column. Pair only fields that belong together, such as start and end time.
- Write the phone layout first. Let content decide breakpoints. Components that appear in several widths use `@container`, pages use `sm:` and `lg:`.
- Use `min-h-dvh`, never `h-screen`. Fixed bars add `env(safe-area-inset-*)` and must not cover content or the focused field.
- Nothing scrolls sideways at 320px except tables, code and formulas, inside their own scrolling box.
- On phones, the main action sits within reach of the thumb. Menus and sheets open near the control that opened them.

## Type

- Two families at most. Four or five sizes per screen, each with a role. Weight 400 for reading, 500 to 600 for emphasis.
- Body text is 16px on phones, and never under 14px for anything people must read. Use 12px only for labels that repeat something visible elsewhere.
- Line height: 1.5 to 1.65 for body, 1.1 to 1.3 for headings. Larger text needs less.
- Figures that change or line up use `tabular-nums`. Numbers in table columns align to the end.
- `text-balance` for headings, `text-pretty` for paragraphs (browsers without it just ignore it).
- Sentence case everywhere. No uppercase tracked labels.
- Size in `rem` so that the browser's text setting works. Fluid sizes use `clamp()` with a `rem` part.

## Color

- Neutrals do most of the work, one accent marks action and selection, and status colors mean status.
- Pair every color meaning with text, a shape or an icon.
- Use semantic tokens in components, never raw values. When making new token values, choose them in OKLCH, where equal lightness steps look equal.
- Dark mode is its own design: a very dark grey rather than black, raised surfaces a little lighter, less saturated colors, borders instead of shadows. Check contrast again, do not assume it.
- Disabled controls may fall under 4.5:1, but people still have to read them. Prefer leaving the control on and explaining what is missing.

## Making it look designed, not generated

Signs of a generated interface, all to be removed: purple or blue gradients, glows, glass blur, gradient text, emoji as icons, an icon in a tinted tile on every card, three identical feature cards, badges that say nothing ("New", "AI-powered"), oversized corners, everything centered, greeting headlines, a shadow on every box, hover effects that lift cards which are not links.

Removing them is half the job. Then give the screen something only this product could have:

- Take it from the product's own world. Here that is the exam paper: ruled lines, the margin line, question numbers, marks in the margin, a teacher's correction.
- Spend it in one place per screen and keep the rest quiet.
- Use real content while designing. A real question and a real student's answer shape a layout that "Lorem ipsum" cannot.
- Small things carry quality: icons of one set and one stroke width, optical alignment of icons with text, inner corners smaller than outer ones, consistent empty space at the end of a list.

Trends such as translucent "glass" surfaces, bento grids and oversized type are choices for a product that suits them, not improvements in themselves. Gradewise does not use them.
