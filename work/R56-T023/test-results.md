# Test Results — R56-T023

## Tool Versions

- **Node.js:** `v26.13.0`
- **npm:** `11.20.0`
- **Playwright:** `1.65.1`
- **Browser:** Playwright Chromium Headless Shell `159.0.8154.6` (`chromium_headless_shell-1255`)

## Command

```bash
node tests/course/r56-t023.mjs
```

## Expected vs. Actual Results

| Check | Expected | Actual | Status |
|---|---|---|---|
| Non-matching `@media` (`360x800`) | `#222` (`rgb(34, 34, 34)`) on `#fff` | `rgb(34, 34, 34)` on `rgb(255, 255, 255)` | Pass |
| Matching `min-width: 600px` (`700x800`) | `blue` (`rgb(0, 0, 255)`) | `rgb(0, 0, 255)` | Pass |
| Matching `orientation: landscape` (`500x300`) | `blue` (`rgb(0, 0, 255)`) | `rgb(0, 0, 255)` | Pass |
| Failed font fixture (`404`) | `CourseDemoFont` fails (`error`), readable fallback rendered | `status: "error"`, 2 readable paragraphs, 0 `pageerror` | Pass |
| Restored font fixture (`200`) | `CourseDemoFont` recovers (`loaded`), 0 console/page errors | `status: "loaded"`, 0 errors | Pass |
| Process exit code | `0` | `0` | Pass |
