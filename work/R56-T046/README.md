# R56-T046 evidence

Page: `editable-samples/pages/font/index.html`
Run: `node tests/course/r56-t046.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Baseline: the page already behaved as documented, so the test is a
regression test — no source file was changed.

Walkthrough: load the page (italic, 24px, cursive, Reset hidden) ->
edit the CSS to "font: normal 2em serif;" (normal, 32px, serif,
Reset shown) -> click Reset (italic, 24px, cursive, Reset hidden).

Result: PASS — 18/18 checks passed.
See results.json and the baseline / edited / after-reset screenshots.

Screenshots (baseline / edited / after-reset) are not included in this push; rerun the test locally to reproduce them.
