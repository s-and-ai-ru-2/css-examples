# Test Results — R56-T021

## Tool Versions

- **Node.js:** `v26.13.0`
- **npm:** `11.20.0`
- **Playwright:** `1.65.1`
- **Browser:** Playwright Chromium Headless Shell `159.0.8154.6` (`chromium_headless_shell-1255`)

## Command

```bash
node tests/course/r56-t021.mjs
```

## Expected vs. Actual Results

| Check | Expected | Actual | Status |
|---|---|---|---|
| Positive `tabindex` count | `0` | `0` | Pass |
| Initial `.box` width (`calc(20% + 100px)`) | `180px` | `180px` | Pass |
| CSS textarea Tab + focus indicator | Focused, `aria-label="CSS code"`, `3px solid rgb(0, 95, 204)` | Focused, `aria-label="CSS code"`, `3px solid rgb(0, 95, 204)` | Pass |
| Keyboard CSS edit (`calc(50% + 20px)`) | `220px` | `220px` | Pass |
| HTML textarea Tab + keyboard edit | `"Keyboard updated"` | `"Keyboard updated"` | Pass |
| `#reset` Tab + `Enter` activation | Restores `180px` and `"My width is calculated."` | Restores `180px` and `"My width is calculated."` | Pass |
| `Shift+Tab` + CSS edit (`160px`) + `Space` on `#reset` | Restores `180px` | Restores `180px` | Pass |
| Page / console / HTTP errors | `0` | `0` | Pass |
| Process exit code | `0` | `0` | Pass |
