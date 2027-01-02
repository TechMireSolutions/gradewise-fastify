# Modern platform and speed

Support dates are from the `web-features` data, read on 2 January 2027. "Newly" means that all main browsers have it since that date. "Widely" means 30 months later. Students use old phones, so:

- **Widely available:** use freely.
- **Newly available:** use if the screen still works without it. Check the result without it once.
- **Limited:** decoration only.

Look up anything not listed at [webstatus.dev](https://webstatus.dev) instead of guessing.

| Need | Use | Status |
|---|---|---|
| Component adapts to its own width | `@container` | Widely |
| Style by content or state | `:has()`, `:user-invalid` | Widely |
| Align across cards | `subgrid` | Widely |
| Modal | `<dialog>` with `showModal()`, `inert` | Widely |
| Heights on phones | `dvh`, `svh` | Widely |
| Color | `oklch()`, `color-mix()`, `light-dark()` | Widely |
| Balanced headings | `text-wrap: balance` | Widely |
| Menus and popovers in the top layer | `popover` | Newly, Jan 2025 |
| Entry animation from hidden | `@starting-style`, `transition-behavior` | Newly, Aug 2024 |
| Accordion without JavaScript | `<details name>` | Newly, Sep 2024 |
| Skip drawing what is off screen | `content-visibility` | Newly, Sep 2025 |
| Same-page view transitions | `document.startViewTransition` | Newly, Oct 2025 |
| Open a dialog without JavaScript | `command` and `commandfor` | Newly, Dec 2025 |
| Textarea grows with its text | `field-sizing: content` | Newly, Jun 2026 |
| Trim space above and below letters | `text-box` | Newly, Aug 2026 |
| Announce without a live region | `ariaNotify()` | Newly, Sep 2026 |
| Progress tied to scrolling | `animation-timeline` | Newly, Oct 2026 |
| Popover tied to its button | CSS anchor positioning | Newly, Dec 2026 |
| Transitions between full page loads | `@view-transition` | Newly, Dec 2026 |
| Close on outside click | `<dialog closedby="any">` | Newly, Dec 2026 |
| Fewer widows in paragraphs | `text-wrap: pretty` | Limited, harmless |
| Fully styled `<select>` | `appearance: base-select` | Limited, falls back to a normal select |
| Hover cards without JavaScript | `interestfor` | Limited, Chromium only |
| Animate to `height: auto` | `interpolate-size` | Limited, Chromium only |

In Gradewise, keep `DialogShell`, `ActionMenu` and `Select`. Do not replace a working, tested component only because a native feature exists. Use the new feature when you build something new or remove code with it.

## Speed

Targets for real users, at the 75th percentile, phones and desktops apart: LCP within 2.5s, INP within 200ms, CLS at most 0.1.

- **LCP:** the main content is in the server's HTML, its image is not lazy and has `fetchPriority="high"`. Two font files at most before first paint.
- **INP:** answer the press first, then do the work. Split long tasks, use `useTransition` or `useDeferredValue` for large updates, and keep typing in long answers free of whole-page renders.
- **CLS:** give images, embeds, skeletons and late notices their space in advance. Never insert a banner above what someone is reading.
- Load heavy parts (PDF, spreadsheets, editors) when they are needed, and start loading on intent.
- Test with CPU slowed 4 times and "Slow 4G". A fast laptop hides every problem students have.
