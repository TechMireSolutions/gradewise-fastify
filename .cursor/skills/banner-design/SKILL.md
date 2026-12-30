---
name: banner-design
description: "Design banners for social media, ads, website heroes and print."
argument-hint: "[platform] [style] [dimensions]"
license: MIT
metadata:
  author: claudekit
  version: "2.0.0"
---

# Banner design

1. Settle purpose, platform or size, text, call to action and brand. Ask only for what is missing. Make one option unless the user wants several.
2. Pick the size and art direction from `references/banner-sizes-and-styles.md`.
3. Build it in HTML/CSS at the exact size. Put real text in HTML, not in generated images.
4. Export a PNG with a browser screenshot at that size, look at it once, and fix what is wrong.
5. Name files `{style}-{width}x{height}.png`.

## Rules

- Keep critical content in the central 70-80%.
- One call to action, at least 44px high.
- At most 2 fonts; body at least 16px, headline at least 32px; contrast at least 4.5:1.
- Ads: text under about 20% of the area.
- Print: 300 DPI, CMYK, 3-5mm bleed.
