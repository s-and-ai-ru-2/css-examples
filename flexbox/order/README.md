# Flexbox Order Examples

Examples demonstrating the CSS `order` property, including [`order.html`](order.html).

## Motion and keyboard focus notes (`order.html`)

- **No motion present**: `order.html` is a static layout demonstration with no CSS animations or transitions (`document.getAnimations().length === 0`). Emulating `prefers-reduced-motion: reduce` leaves all layout information and controls (`#code`, `#reset`, and flex item links) fully usable.
- **Keyboard focus**: Flex item links define `.box > * a:focus { background-color: yellow; color: black; }`, keeping keyboard focus clearly visible across desktop and narrow mobile viewports.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/flexbox/order/order.html`.

## Run automated browser test

```bash
npm ci
node tests/course/r56-t039.mjs
```
