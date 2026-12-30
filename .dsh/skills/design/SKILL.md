---
name: design
description: "Create logos, corporate identity mockups, icons, social images and presentations. Not for app UI code."
argument-hint: "[design-type] [context]"
license: MIT
metadata:
  author: claudekit
  version: "2.2.0"
---

# Design

Open only the reference for the task at hand.

| Task | Use |
|---|---|
| Logo | `references/logo-design.md`; styles, colors and prompts in `logo-style-guide.md`, `logo-color-psychology.md`, `logo-prompt-engineering.md` |
| Corporate identity mockups | `references/cip-design.md`; details in `cip-deliverable-guide.md`, `cip-style-guide.md`, `cip-prompt-engineering.md` |
| SVG icons | `references/icon-design.md` |
| Social images | `references/social-photos-design.md` |
| Slides, banners, brand voice, design tokens | the `slides`, `banner-design`, `brand` or `design-system` skill |

## Scripts

Run from the repository root. Generating needs `GEMINI_API_KEY` and `pip install google-genai pillow`; searching needs neither. Generation is billed to that key, so agree the number of images first. Run a script with `--help` for all options.

```bash
D=.claude/skills/design/scripts
python3 $D/logo/search.py "tech startup modern" --design-brief -p "Brand"   # or --domain style|color|industry
python3 $D/logo/generate.py --brand "Brand" --style minimalist --industry tech
python3 $D/cip/search.py "tech startup" --cip-brief -b "Brand"              # or --domain deliverable|style|industry|mockup
python3 $D/cip/generate.py --brand "Brand" --logo logo.png --deliverable "business card" --industry consulting   # --set for all
python3 $D/cip/render-html.py --brand "Brand" --industry consulting --images <folder>
python3 $D/icon/generate.py --prompt "settings gear" --style outlined --sizes "16,24,48" --output-dir ./icons
```

Logos are generated on a white background.
