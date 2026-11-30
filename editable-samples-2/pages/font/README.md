# Editable Font Example (`editable-samples-2/pages/font`)

Interactive font shorthand playground in [`index.html`](index.html) using `#example-choice-list`, `#output`, and `#example-element`.

## Main visible behavior

- On load, the `initial-choice="true"` option (`font: 1.2em "Open Sans", sans-serif;`) is selected and applied to `#example-element`.
- Clicking another `.example-choice` (such as `font: italic 2em "Open Sans", serif;`) marks it `.selected` and updates `#example-element` computed styles (`font-style: italic`, `font-size: 32px`).

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/editable-samples-2/pages/font/index.html`.

## Run automated browser test

```bash
npm ci
node tests/course/r56-t040.mjs
```

The Playwright check verifies both the real page (passing) and a temporary in-memory mutated fixture with the `.example-choice` click handler removed (failing the behavioral assertion as expected, with no mutation left in the application).
