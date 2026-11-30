# R56-T047 evidence

Page: `learn/inspecting/inspecting.html`
Run: `node tests/course/r56-t047.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Baseline: the page is static — no animations, no transitions, and
no focusable controls. Reduced-motion emulation was checked at
1280px and 390px: layout, box widths and text are identical to
the default layout. Keyboard focus was checked with a probe
control added only inside the test run (the source has none):
Tab reaches it and its outline stays visible at both widths.
The page has no outline: none rule.

Result: PASS — 28/28 checks passed.
See results.json. Screenshots are not included in this push; rerun the test to reproduce them.
