# Font Features Examples

Interactive examples demonstrating CSS font feature properties, including `font-kerning` and `font-feature-settings` in [`font-kerning.html`](font-kerning.html).

## Run locally

Serve the repository root with a static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/font-features/font-kerning.html`.

## Run automated browser test

```bash
npm ci
node tests/course/r56-t036.mjs
```

The Playwright check verifies:

- Feature-present path: `#demo1_control` toggles `font-kerning` (`normal` vs `none`), `#demo2_control` toggles `font-feature-settings` (`"kern" 1` vs `"kern" 0`), and `#reset` restores both.
- Feature-absent path: when `CSS.supports` reports `font-kerning` or `font-feature-settings` as unsupported, the controls are disabled and explicit fallback messages are displayed in `#demo1_support` and `#demo2_support`.
