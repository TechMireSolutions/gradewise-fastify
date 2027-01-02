# Reviewing a screen

## 1. Run the two checks

Static, for Gradewise source. Without arguments it reads the frontend files changed since the last commit:

```bash
node .claude/skills/ui-ux/scripts/check-ui.mjs [file or folder ...]
```

In the page: run the content of `scripts/page-audit.js` in the browser's console or with the browser's JavaScript tool, at 375px and 1280px, in light and dark. It returns sideways overflow, small targets, low contrast, missing names and labels, and heading or landmark problems. It looks at what is on screen now, so open dialogs and menus first. Text over images or transparency is listed as `contrastUnknown`: judge it by eye.

Both only find candidates. Confirm each before reporting or changing it.

## 2. Go through it by hand

- [ ] Within 5 seconds: what is this, and what do I do next?
- [ ] The main task from start to end with the keyboard only. Focus is always visible and never lost.
- [ ] 375px, 320px, 1280px, and 200% zoom
- [ ] Light and dark
- [ ] An Urdu exam, if the screen shows exam content
- [ ] Loading, empty, error, very long content, no permission
- [ ] Reduced motion
- [ ] Refresh, Back, and a double click on the main button
- [ ] The wording read aloud

## 3. Report

Order by harm to the person, not by how easy it is to fix.

| Level | Means |
|---|---|
| Blocker | Someone cannot finish, loses work, or is misled |
| Serious | WCAG AA failure, or many people will struggle |
| Moderate | Slower or confusing, but people manage |
| Polish | Only looks |

For each: where (`file:line`), what happens and to whom, and the fix. Name what works too, so that it is kept. Do not report a matter of taste as a problem, and say what you did not check.

When asked to fix as well: structure and blockers first, then states, accessibility, and looks last. Take screenshots before and after at the same size. Then run the frontend checks from `AGENTS.md`.

## Sources

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [what is new in it](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/), [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/), [Timing adjustable](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable), [Baseline](https://web.dev/baseline), [Web Vitals](https://web.dev/articles/vitals), [Guidelines for Human-AI Interaction](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/).
