# Media Queries (`learn/media-queries`)

Demonstrates CSS `@media` queries, including `or.html` (`@media screen and (min-width: 600px), screen and (orientation: landscape)`), with explicit readable fallback typography and colors when neither media condition matches or a web font fails to load.

## Run locally

Serve the repository root with a local HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/learn/media-queries/or.html` in a browser.

## Run empty/error & fallback regression test

Install test dependencies once from the repository root:

```bash
npm install
npx playwright install chromium
```

Run the Playwright regression check for `or.html`:

```bash
node tests/course/r56-t023.mjs
```

The test verifies:
- Readable fallback styling (`#222` on `#fff` with system sans-serif stack) when `@media` conditions do not match (`360x800` portrait).
- Media-query match recovery for `min-width: 600px` (`700x800`) and `orientation: landscape` (`500x300`) where `body` color becomes `blue`.
- Failed font asset fixture (`404` on `/__fixture__/course-font.woff2`) falls back cleanly without uncaught page errors while preserving readable `<main>` content.
- Restoring the font asset fixture recovers cleanly with `document.fonts` loaded and zero errors.
