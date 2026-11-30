# R56-T048 evidence

Page: `tools/box-shadow-generator/index.html`
Companion: `tools/box-shadow-generator/text-rendering.html`
Run: `node tests/course/r56-t048.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Baseline: the generator has no free-text input and script.js
uses textContent (15 uses) and never innerHTML, so fixture text
already stays text. The companion example was added instead of
changing unrelated markup.

Test string: `<img src=x onerror="window.__xssFired=true">`
It appears literally as text in both the generator trace and the
companion, creates no <img> element and fires no handler.

Result: PASS — 18/18 checks passed.
See results.json. Screenshots are not included in this push; rerun the test to reproduce them.
