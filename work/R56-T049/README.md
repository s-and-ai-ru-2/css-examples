# R56-T049 evidence

Page: `learn/writing-modes/float.html`
Run: `node tests/course/r56-t049.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Main behaviour: the preview box is 200px inline-size in
horizontal-tb writing mode; the star image floats inline-start
with 10px margins on the inline-end and block-end.

Deliberate break: the editable CSS was changed at runtime so
the image floated none — the test detected float: none, which
differs from the correct inline-start. Reset restored the
original CSS and HTML, so the final application has no mutation.

Result: PASS — 15/15 checks passed.
See results.json. The correct / broken / after-reset screenshots are not included in this push; rerun the test to reproduce them.
