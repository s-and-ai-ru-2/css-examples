# Test Inputs — `tests/course/r56-t022.mjs`

1. **Server & Contexts:** Local Node `http` server bound to `127.0.0.1` (ephemeral port). Fresh Chromium `BrowserContext` per viewport.
2. **Viewports Tested:**
   - Mobile: `360 x 800`
   - Desktop: `1280 x 800`
3. **Assertions Executed at Each Viewport:**
   - `/houdini/css_painting_api/boxbg.js` served with HTTP `200` and `CSS.paintWorklet` present.
   - `document.documentElement.scrollWidth <= window.innerWidth` and `document.body.scrollWidth <= window.innerWidth`.
   - Zero elements with bounding boxes outside `[0, innerWidth]`.
   - All 18 `ul > li` elements have positive dimensions, `scrollWidth <= clientWidth + 1`, `background-image` includes `paint(boxbg)`, non-empty `--boxColor`, and strictly increasing vertical positions.
   - Zero `pageerror`, `console.error`, or HTTP >= 400 errors.
4. **Cross-Viewport Assertion:** Exact equality of rendered `<li>` text sequence between `360x800` and `1280x800`.
