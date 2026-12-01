# Test Inputs — `tests/course/r56-t021.mjs`

1. **Server & Context:** Local Node `http` server bound to `127.0.0.1` (ephemeral port), fresh Chromium `BrowserContext` (`1024x800`).
2. **Initial Check:** Verify zero `[tabindex]` > 0 elements; verify `.wrapper` width `400px`, `.box` width `180px`, `.box` text `"My width is calculated."`.
3. **Tab 1 (`.playable-css`):**
   - Assert `aria-label="CSS code"`, `:focus-visible` matches, `outlineWidth >= 2px`.
   - Select all and type `.wrapper { width: 400px; }\n.box { width: calc(50% + 20px); }`.
4. **Tab 2 (`.playable-html`):**
   - Assert `aria-label="HTML code"`, `:focus-visible` matches, `outlineWidth >= 2px`.
   - Select all and type `<div class="wrapper"><div class="box">Keyboard updated</div></div>`.
5. **Tab 3 (`#reset`) + Enter:**
   - Assert `#reset` focused, `:focus-visible` matches, `outlineWidth >= 2px`.
   - Press `Enter`.
6. **Reverse Traversal + Space Activation:**
   - Press `Shift+Tab` twice back to `.playable-css`.
   - Edit CSS to `.wrapper { width: 300px; }\n.box { width: calc(50% + 10px); }` (expected `160px`).
   - `Tab` twice to `#reset` and press `Space`.
