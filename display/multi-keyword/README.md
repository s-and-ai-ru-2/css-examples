# Multi-Keyword Values of `display`

Examples demonstrating multi-keyword `display` values. This walkthrough covers
[`span-flex.html`](span-flex.html), the Playwright check for it, and the evidence
recorded under `work/R56-T026/`.

## `span-flex.html` — a `<span>` as a flex container

The page shows that a `<span>`, normally an *inline* box, becomes a flex
container as soon as its CSS sets `display: flex`: the text nodes inside it
(`Some text` and `<em>emphasized text</em>`) turn into flex items laid out with
`justify-content: space-between`. The example is self-contained — no external
CSS, JS or images.

### Run it

Open the file directly in a browser:

```bash
open display/multi-keyword/span-flex.html
```

or serve the repository root with any static server (the page is served at
`/display/multi-keyword/span-flex.html`).

### Walkthrough of the controls

| Control | What it does |
| --- | --- |
| First textarea (`.playable-css`) | Editable CSS. On every `input` event the contents are copied into the page's `<style class="editable">`, so style changes apply live. |
| `#code` textarea | Editable HTML snippet (`.playable-html`). On every `input` event its value replaces the `<section>` markup, re-rendering the example live. |
| `#reset` button (`#reset`) | Restores both textareas to the values captured at load time and re-runs the render function, returning the page to its original state. |

Try it: edit the markup in `#code` (e.g. add another element) and watch the
section update immediately, change `justify-content` in the CSS textarea, then
press **Reset** to restore everything.

## Test

The check lives at [`tests/course/r56-t026.mjs`](../../tests/course/r56-t026.mjs)
(R56-T026). It starts its own static HTTP server on an ephemeral loopback port,
opens the page in a fresh Playwright (Chromium) context, and asserts:

- the page loads with HTTP 200, the expected title, and **no** unexpected
  `console.error` or `pageerror` events;
- `#code` exists exactly once and holds the original HTML snippet;
- `#reset` exists, is visible and enabled;
- the rendered `<span class="flex">` computes to `display: flex`;
- editing `#code` live-updates the rendered `<section>`;
- editing the CSS textarea live-updates computed styles;
- clicking `#reset` restores the original HTML, CSS and rendering.

Run it from the repository root:

```bash
npm install                # once; installs playwright
npx playwright install chromium   # once, if the browser is missing
node tests/course/r56-t026.mjs    # or: npm run test:r56-t026
```

The check exits `0` on success and `1` on any assertion failure or unexpected
browser error; the browser and HTTP server are always closed.

### Evidence

Each run writes evidence to `work/R56-T026/`:

- `baseline/` — captures taken before the walkthrough was added
  (`page.png`, `checks.json`, `console.log`);
- `post-check/` — written by `tests/course/r56-t026.mjs` on every run
  (override the location with the `EVIDENCE_DIR` environment variable).

## Other examples in this directory

`block-flow-root.html`, `inline-block.html`, `inline-flex.html` and
`multi-keyword-flex.html` cover related multi-keyword `display` cases.
