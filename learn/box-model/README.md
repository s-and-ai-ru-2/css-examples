# Box model examples

Box-model demos for the Learn area: `block.html`, `border.html`,
`box-models.html`, `inline.html`, `inline-block.html`,
`inline-block-nav.html`, `inline-box-model.html`, `margin.html`,
`margin-collapse.html` and `padding.html`. This walkthrough covers
[`block.html`](block.html), its `#reset` button, reduced-motion behaviour,
keyboard focus, and the Playwright regression check (R56-T028).

## `block.html` — box model: block

The preview shows the box model in action: two `<p>` elements and a `<ul>`
with three `<li>` items, plus a `<span class="block">` forced to
`display: block` inside a paragraph (with a plain `<span>` beside it for
contrast). Borders and padding make each box visible.

### Run it

Open the file directly in a browser:

```bash
open learn/box-model/block.html
```

or serve the repository root with any static server (the page is served at
`/learn/box-model/block.html`).

### Walkthrough of the controls

| Control | What it does |
| --- | --- |
| First textarea (`.playable-css`) | Editable CSS. On every `input` event its value is applied to the page's `<style class="editable">`, so style changes (borders, padding, `display`) apply live. |
| Second textarea (`.playable-html`) | Editable HTML fixture. On every `input` event the markup is re-rendered into the preview `<section>`. |
| `#reset` button (`#reset`) | Restores both textareas to the values captured at load time and re-renders, returning the page to its original state. |

### Motion

The page is **static**: it defines no CSS animations, no transitions and no
`@keyframes`, and starts no Web Animations. There is therefore no motion to
disable — `prefers-reduced-motion: reduce` changes nothing, and all content
and controls stay intact and usable (the check asserts this rather than
inventing animations).

### Keyboard focus

The interactive elements are the two textareas and `#reset`. Tab reaches all
three in order, and each shows the browser's default visible focus indicator
(`outline-style: auto` with a non-zero width) at both a desktop (1280×900)
and a narrow/mobile (375×667) viewport. No custom focus suppression exists,
so no source change was needed.

## Test

The check lives at [`tests/course/r56-t028.mjs`](../../tests/course/r56-t028.mjs)
(R56-T028). It starts its own static HTTP server on an ephemeral loopback
port, runs in fresh Playwright (Chromium) contexts, and asserts:

- the page loads with HTTP 200, the expected title, and no `pageerror`s or
  console errors;
- `#reset` exists, is visible and enabled;
- the fixture renders (two paragraphs, three list items, `.block` span is
  `display: block`, `ul` is `display: flex`);
- the page defines no animations, transitions, `@keyframes` or Web Animations;
- live CSS and HTML textarea edits apply, and `#reset` restores the original
  fixture, CSS, HTML and rendering;
- with `prefers-reduced-motion: reduce`, content and controls remain intact
  and usable (CSS editing and `#reset` still work);
- Tab reaches the CSS textarea, the HTML textarea and `#reset` with a visible
  focus indicator at both desktop and narrow widths.

Run it from the repository root:

```bash
npm install                # once; installs playwright
npx playwright install chromium   # once, if the browser is missing
node tests/course/r56-t028.mjs    # or: npm run test:r56-t028
```

The check exits `0` on success and `1` on any assertion failure or unexpected
browser error; the browser and HTTP server are always closed.

### Evidence

Each run writes evidence to `work/R56-T028/`:

- `baseline/` — pre-check audit (`checks.json`, `console.log`, and
  `desktop-focus.png`, `narrow-focus.png`, `reduced-motion.png`);
- `post-check/` — written by `tests/course/r56-t028.mjs` on every run
  (override the location with the `EVIDENCE_DIR` environment variable).