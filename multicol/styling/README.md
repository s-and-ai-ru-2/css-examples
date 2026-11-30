# Multicol Styling Examples

Examples demonstrating CSS multi-column styling properties, including `column-gap` in [`column-gap.html`](column-gap.html).

## Text-rendering contract

- [`column-gap.html`](column-gap.html) is an intentional live HTML/CSS playground where `#code` updates the `<section>` via `innerHTML` for teaching markup changes.
- [`column-gap-text-preview.html`](column-gap-text-preview.html) is an isolated plain-text companion example that renders user input strictly via `textContent` so HTML-like strings such as `<img src=x onerror=...>` appear as literal text without creating DOM elements or executing event handlers.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/multicol/styling/column-gap.html` or `http://127.0.0.1:8000/multicol/styling/column-gap-text-preview.html`.

## Run automated browser test

```bash
npm ci
node tests/course/r56-t038.mjs
```
