# Flexbox Box Alignment (`box-alignment/flexbox`)

Interactive MDN CSS examples for Flexbox alignment, including `gap.html` (`row-gap` and `column-gap` with live `#code` HTML editor, CSS editor, and `#reset` control).

## Run locally

Serve the repository root with a local HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/box-alignment/flexbox/gap.html` in a browser.

## Run DOM lifecycle & repeated initialization regression test

Install test dependencies once from the repository root:

```bash
npm install
npx playwright install chromium
```

Run the Playwright regression check for `gap.html`:

```bash
node tests/course/r56-t024.mjs
```

The test verifies:
- Event listeners (`reset` click, `#code` input, `.playable-css` input, `window` load) are registered once without duplication across repeated interactions and `load` events.
- Repeated edits to `#code` and `.playable-css` followed by `#reset` produce exactly one intended DOM/style update with no duplicated `.box` or child nodes and zero leaked timers.
- Isolated test-harness cleanup leaves zero active test-created timers or listeners.
