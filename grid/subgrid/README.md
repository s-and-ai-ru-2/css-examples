# Subgrid examples

Subgrid demos: `adding-line-names.html`, `both.html`, `columns.html`,
`gap.html`, `implicit.html`, `line-names.html`, `no-implicit.html` and
`rows.html`. This walkthrough covers [`gap.html`](gap.html), its `#reset`
button, the safe fixture-rendering contract shared by these pages, and the
Playwright regression check (R56-T027).

## `gap.html` — subgrid: gap inherited

The preview shows a `.grid` with nine columns and four rows whose `gap` is
inherited by an `.item` that is itself a grid (`display: grid` with
`grid-template-columns: subgrid`), with two `.subitem` boxes placed on the
subgrid tracks.

### Run it

Open the file directly in a browser:

```bash
open grid/subgrid/gap.html
```

or serve the repository root with any static server (the page is served at
`/grid/subgrid/gap.html`).

### Walkthrough of the controls

| Control | What it does |
| --- | --- |
| First textarea (`.playable-css`) | Editable CSS. On every `input` event its value is applied as plain text to the page's `<style class="editable">`, so style changes — including `gap` — apply live. |
| Second textarea (`.playable-html`) | Editable HTML fixture. On every `input` event the markup is re-rendered into the preview `<section>`. |
| `#reset` button (`#reset`) | Restores both textareas to the values captured at load time and re-renders, returning the page to its original state. |

### Safe fixture rendering

The HTML textarea is untrusted input, so `grid/playable.js` (the shared
harness for every page in `grid/`) no longer inserts it with `innerHTML`.
Instead the markup is parsed into an **inert `DOMParser` document** (where no
script runs and no event handler fires) and rebuilt from an allowlist:

- structural/inline elements (`div`, `span`, `p`, `img`, `ul`, tables, …) and
  the attributes `class`, `id`, `title`, `style`, `dir`, `lang`, `hidden`,
  `alt`, `colspan`, `rowspan` are kept — so every grid fixture renders
  exactly as before;
- `img[src]` / `a[href]` are kept only for safe URL schemes (http, https,
  data images, mailto);
- everything else — every `on*` handler, `<script>`, `<iframe>`, `<style>`,
  and other active content — is dropped.

So typing `<img src=x onerror="window.__xssFired = true">` renders a plain
`<img>` and never executes anything. The CSS textarea keeps its intentional
live-editing contract (CSS cannot execute script in modern browsers).

## Test

The check lives at [`tests/course/r56-t027.mjs`](../../tests/course/r56-t027.mjs)
(R56-T027). It starts its own static HTTP server on an ephemeral loopback
port, opens the page in a fresh Playwright (Chromium) context, and asserts:

- the page loads with HTTP 200, the expected title, and no `pageerror`s;
- `#reset` exists, is visible and enabled;
- the fixture renders: one `.grid .item` that is a grid with `subgrid` tracks;
- CSS textarea edits apply live (`outline` turns magenta);
- an XSS payload typed into the HTML textarea does **not** execute
  (`window.__xssFired` stays `false`, no `onerror`/`script` in the DOM, the
  allowed `<img>` still renders);
- a text payload renders its text (`createTextNode` path) with `<script>` dropped;
- `#reset` restores the original HTML fixture, CSS and rendering;
- the only tolerated console errors are resource-load errors from the
  deliberately broken image in the test payload.

Run it from the repository root:

```bash
npm install                # once; installs playwright
npx playwright install chromium   # once, if the browser is missing
node tests/course/r56-t027.mjs    # or: npm run test:r56-t027
```

The check exits `0` on success and `1` on any assertion failure or unexpected
browser error; the browser and HTTP server are always closed. Verified both
ways: it fails against the pre-fix harness and passes with the fix.

### Evidence

Each run writes evidence to `work/R56-T027/`:

- `baseline/` — pre-fix capture proving the original vulnerability
  (`window.__xssFired` became `true` when the payload was typed);
- `compat/pre-fix/` and `compat/post-fix/` — rendered section HTML and
  computed styles for all 16 pages that share `grid/playable.js`, captured
  before and after the fix; `diff -r` reports them byte-identical;
- `post-check/` — written by `tests/course/r56-t027.mjs` on every run
  (override the location with the `EVIDENCE_DIR` environment variable).
