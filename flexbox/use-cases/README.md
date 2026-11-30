# Flexbox Use Cases

Examples demonstrating common Flexbox layout patterns, including equal-height cards with bottom-aligned footers in [`cards.html`](cards.html).

## Entry point & local setup

Serve the repository root with a static HTTP server:

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/flexbox/use-cases/cards.html` in your browser.

## Walkthrough (`cards.html`)

1. **Initial layout observation**:
   - The `.cards` container uses CSS Grid (`grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))`), so both `.card` items stretch to the same height.
   - Each `.card` is a column flex container (`display: flex; flex-direction: column;`) and `.card .content` has `flex: 1 1 auto;`, pushing both `<footer>` elements to the bottom edge so their bottom coordinates match.
2. **Edit interaction (`.playable-css` and `#code`)**:
   - Replacing `.card .content { flex: 1 1 auto; }` with `.card .content { flex: 0 0 auto; }` in `.playable-css` stops the short card's content from growing, so the first card's `<footer>` moves upward while the second card's `<footer>` stays at the bottom.
3. **Reset interaction (`#reset`)**:
   - Clicking `#reset` restores the original CSS and HTML (`#code`), returning both `<footer>` elements to aligned bottom positions.

## Run automated browser test

```bash
npm ci
node tests/course/r56-t037.mjs
```
