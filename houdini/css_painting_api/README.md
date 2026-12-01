# CSS Painting API (`houdini/css_painting_api`)

Demonstrates the CSS Houdini Painting API (`CSS.paintWorklet.addModule("boxbg.js")` and `background-image: paint(boxbg)`) with CSS custom properties (`--boxColor`, `--widthSubtractor`).

## Run locally

Serve the repository root over HTTP (required for `paintWorklet.addModule`):

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/houdini/css_painting_api/example-boxbg.html` in a Chromium-based browser.

## Run responsive-layout regression test

Install test dependencies once from the repository root:

```bash
npm install
npx playwright install chromium
```

Run the Playwright regression check for `example-boxbg.html`:

```bash
node tests/course/r56-t022.mjs
```

The test verifies at both `360x800` (mobile) and `1280x800` (desktop):
- No unintended horizontal overflow (`scrollWidth <= innerWidth`).
- No clipped list items or controls.
- Identical rendered list content and monotonic vertical order across both viewports.
- `boxbg.js` loads with HTTP 200 and `paint(boxbg)` applies without page or console errors.
