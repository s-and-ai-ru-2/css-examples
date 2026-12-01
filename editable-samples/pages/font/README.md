# Editable Font Sample (`editable-samples/pages/font`)

Interactive MDN CSS live example demonstrating the CSS `font` shorthand property (`font: italic 1.5em cursive;`) with a CodeMirror `#editor`, `#reset` button, `#output` preview, and explicit `@supports` / `CSS.supports` fallback handling.

## Run locally

Serve the repository root with a local HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/editable-samples/pages/font/index.html` in a browser.

## Run browser feature-support regression test

Install test dependencies once from the repository root:

```bash
npm install
npx playwright install chromium
```

Run the Playwright regression check for `editable-samples/pages/font/index.html`:

```bash
node tests/course/r56-t025.mjs
```

The test verifies:
- **Supported path:** `CSS.supports("font", "italic 1.5em cursive")` passes, `#output` renders italic cursive text, live edits via `#editor` update `#example-element`, and `#reset` restores the initial CSS.
- **Unsupported declaration path:** Entering an unsupported CSS `font` declaration shows `#feature-status` fallback feedback while `#reset` remains usable to recover.
- **Stubbed unsupported browser feature path:** Overriding `CSS.supports` to return `false` renders explicit fallback text in `#feature-status`, disables `#reset` and the editor, and preserves readable `@supports` fallback styling in `#output` without page errors.
