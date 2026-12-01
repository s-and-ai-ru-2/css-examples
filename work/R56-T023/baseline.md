# Baseline Behavior — `learn/media-queries/or.html`

Inspected `learn/media-queries/or.html` prior to edits.

## Observations

1. **Page type:** Pure static HTML + CSS media-query example with no external scripts, stylesheets, images, or APIs.
2. **Teaching purpose:** Demonstrates comma-separated (`or`) media queries: `@media screen and (min-width: 600px), screen and (orientation: landscape) { body { color: blue; } }`.
3. **Baseline behavior:**
   - Portrait narrow (`360x800`): neither media condition matches; `body` fell back to browser defaults (`color: rgb(0, 0, 0)`, `backgroundColor: rgba(0, 0, 0, 0)`, `fontFamily: Times`).
   - Wide (`800x600`) and landscape (`500x300`): `body` color becomes `rgb(0, 0, 255)` (`blue`).
4. **Gaps identified:**
   - No `<main>` landmark wrapping the primary content region.
   - No explicit fallback `font-family` stack, `background-color`, `color`, or `line-height` outside the `@media` block when media conditions do not match or when a web font is unavailable.

## Changes Applied

- Added explicit base fallback rules in `learn/media-queries/or.html` (`background-color: #fff; color: #222; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.5;`) before the `@media` block, preserving the exact `@media` teaching behavior.
- Wrapped the two content paragraphs in `<main>`.
- Added `learn/media-queries/README.md` with local run and Playwright regression instructions.
