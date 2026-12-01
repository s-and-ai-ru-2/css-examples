# Values and Units (`learn/values-units`)

Interactive MDN CSS examples demonstrating CSS values and units, including `calc.html` (`calc()` width calculation with a live CSS/HTML editor and `#reset` control).

## Run locally

Serve the repository root with a local HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/learn/values-units/calc.html` in a browser.

## Run keyboard regression test

Install test dependencies once from the repository root:

```bash
npm install
npx playwright install chromium
```

Run the Playwright keyboard interaction regression check for `calc.html`:

```bash
node tests/course/r56-t021.mjs
```

The test verifies:
- `Tab` and `Shift+Tab` traversal across `.playable-css`, `.playable-html`, and `#reset` with no positive `tabindex` attributes.
- Visible `:focus-visible` focus indicators on all interactive controls.
- Keyboard editing of CSS/HTML updates the preview (`calc()` computed width and DOM text).
- Keyboard activation (`Enter` and `Space`) of `#reset` restores the original CSS, HTML, and rendered preview.
