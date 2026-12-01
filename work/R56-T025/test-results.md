# Test Results — R56-T025

## Tool Versions

- **Node.js:** `v26.13.0`
- **npm:** `11.20.0`
- **Playwright:** `1.65.1`
- **Browser:** Playwright Chromium Headless Shell `159.0.8154.6` (`chromium_headless_shell-1255`)

## Command

```bash
node tests/course/r56-t025.mjs
```

## Expected vs. Actual Results

| Check | Expected | Actual | Status |
|---|---|---|---|
| `element.css` `@supports` rule | Present with longhand fallback | Present with longhand fallback | Pass |
| Supported path initial state | `data-feature-supported="true"`, `italic 24px cursive`, status hidden | `data-feature-supported="true"`, `italic 24px cursive`, status hidden | Pass |
| Supported live edit (`bold 20px sans-serif`) | `700`, `20px`, `#reset` visible | `700`, `20px`, `#reset` visible | Pass |
| Unsupported CSS declaration (`font: 1.5em;`) | `#feature-status` visible with declaration warning, `#reset` recovers | `#feature-status` visible, `#reset` recovers | Pass |
| Stubbed unsupported `CSS.supports` | `data-feature-supported="false"`, `#reset` & editor disabled, fallback typography visible | `data-feature-supported="false"`, `#reset` & editor disabled (`readOnly: "nocursor"`), fallback `italic 24px` visible | Pass |
| Page / console / HTTP errors | `0` | `0` | Pass |
| Process exit code | `0` | `0` | Pass |
