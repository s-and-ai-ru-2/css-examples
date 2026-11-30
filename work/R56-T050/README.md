# R56-T050 evidence

Page: `learn/backgrounds-borders/size.html`
Run: `node tests/course/r56-t050.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Feature: background-size. Supported path: CSS.supports is true,
computed background-size is 100px 192px, repeat no-repeat, and
the balloons.jpg image (640x427) loads. Editing the CSS changes
the size and Reset restores 100px 192px.

Unsupported path: stubbed in the test only — CSS.supports was
stubbed to return false. The fallback then shows explicit text
("Background sizing is not supported in this browser — the image
is shown at its natural size.") and the size control is disabled,
instead of pretending the feature exists. The source page itself
has no fallback and was not changed.

Result: PASS — 17/17 checks passed.
See results.json. Screenshots are not included in this push; rerun the test to reproduce them.
