# Test Inputs — `tests/course/r56-t023.mjs`

1. **Media-Query Fallback & Recovery:**
   - `360x800` (portrait, `< 600px`): Assert fallback `color: rgb(34, 34, 34)`, `backgroundColor: rgb(255, 255, 255)`, `sans-serif` font stack, and both `<main> p` paragraphs visible.
   - `700x800` (`min-width: 600px`): Assert `color: rgb(0, 0, 255)`.
   - `500x300` (`orientation: landscape`): Assert `color: rgb(0, 0, 255)`.
2. **Failed Font Asset Fixture (Static Page Fallback):**
   - Intercept `/__fixture__/course-font.woff2` with HTTP `404` and inject `@font-face` (`font-display: swap`) for `"CourseDemoFont"` falling back to `system-ui, -apple-system, ..., sans-serif`.
   - Trigger `document.fonts.load('1em "CourseDemoFont"')` and wait for `document.fonts.ready`.
   - Assert `"CourseDemoFont"` status is not `loaded` (`error`), zero uncaught `pageerror`s occur, and `<main>` paragraphs remain visible with fallback styling.
3. **Restored Font Asset Fixture (Recovery):**
   - Switch route `/__fixture__/course-font.woff2` to serve repository font `variable-fonts/fonts/Roboto-VF.woff2` with HTTP `200`.
   - Reload page, re-apply `@font-face`, and assert `"CourseDemoFont"` reaches `status === "loaded"` with zero `pageerror` or `console.error` events.
