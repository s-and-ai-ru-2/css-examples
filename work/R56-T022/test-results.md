# Test Results — R56-T022

## Tool Versions

- **Node.js:** `v26.13.0`
- **npm:** `11.20.0`
- **Playwright:** `1.65.1`
- **Browser:** Playwright Chromium Headless Shell `159.0.8154.6` (`chromium_headless_shell-1255`)

## Command

```bash
node tests/course/r56-t022.mjs
```

## Expected vs. Actual Results

| Check | Expected | Actual | Status |
|---|---|---|---|
| Mobile `360x800` horizontal overflow | `docScrollWidth <= 360` | `docScrollWidth = 360`, `ulWidth = 344` | Pass |
| Desktop `1280x800` horizontal overflow | `docScrollWidth <= 1280` | `docScrollWidth = 1280`, `ulWidth = 1264` | Pass |
| Overflowing/clipped elements | `0` at both widths | `0` at both widths | Pass |
| List items rendered & ordered | `18` identical items in order | `18` identical items in order | Pass |
| `boxbg.js` PaintWorklet loaded & applied | HTTP `200`, `paint(boxbg)` | HTTP `200`, `paint(boxbg)` | Pass |
| Page / console / HTTP errors | `0` | `0` | Pass |
| Process exit code | `0` | `0` | Pass |
