# R56-T029 baseline — `learn/tasks/grid/grid1.html`

Unmodified baseline capture taken before writing the regression check.

## Environment

| Item | Value |
| --- | --- |
| Node.js | `v22.23.1` |
| Playwright | `1.65.1` (Chromium, headless) |
| Page | `/learn/tasks/grid/grid1.html` (served from the repository root over `127.0.0.1`, ephemeral port) |
| Viewport | 1280 × 900 |
| Capture date | 2026-12-01 |

Raw capture: `work/R56-T029/baseline.json`.

## What the page is

`grid1.html` is the "Grid Layout One" learner task (see
`learn/tasks/grid/marking.md`). The preview holds a `.grid` container with four
`<div>` children (`One`, `Two`, `Three`, `Four`). The editable CSS rule is
**empty**:

```css
.grid {

}
```

so the learner's job is to add the grid declaration. The shared harness
`learn/tasks/playable.js` re-renders the fixture on every `input` event in the
CSS/HTML textareas, and `#reset` restores both textareas to the values captured
at load time and re-renders.

## Recorded inputs and results

### 1. Page load

| Check | Expected | Actual |
| --- | --- | --- |
| HTTP status | 200 | 200 |
| Title | `Grid: task 1` | `Grid: task 1` |
| `#reset` count / visible | 1 / true | 1 / true |
| CSS textarea value | `.grid {\n\n}\n` | `.grid {\n\n}\n` |
| HTML textarea value | 4 child `<div>`s | 4 child `<div>`s |
| Console messages / page errors | 0 / 0 | 0 / 0 |

### 2. Baseline grid geometry (empty `.grid {}` rule)

| Property | Actual |
| --- | --- |
| `.grid` `display` | `block` |
| `.grid` `grid-template-columns` | `none` |
| `.grid` `gap` | `normal` |
| `.grid` width | 700px |
| Item boxes | `One` (11, 11, 700×51.98), `Two` (11, 62.98, 700×51.98), `Three` (11, 114.97, 700×51.98), `Four` (11, 166.95, 700×51.98) |

Items are stacked full-width in a single column: same `x`, increasing `y`.

### 3. Modified CSS (marking-guide solution applied to the editable rule)

Input:

```css
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 20px;
}
```

| Property | Expected | Actual |
| --- | --- | --- |
| `.grid` `display` | `grid` | `grid` |
| `grid-template-columns` | three tracks | `220px 220px 220px` |
| `gap` / `row-gap` / `column-gap` | `20px` | `20px` / `20px` / `20px` |
| Item boxes | 3 per row, 20px gutters | `One` (11, 11), `Two` (251, 11), `Three` (491, 11), `Four` (11, 82.98), each 220×51.98 |

The layout changes measurably: items 1–3 share a row (`y` equal, `x` increases
by 240px = 220px track + 20px gap) and item 4 wraps to a second row.

### 4. After clicking `#reset`

| Check | Expected | Actual |
| --- | --- | --- |
| CSS textarea value | `.grid {\n\n}\n` | `.grid {\n\n}\n` |
| HTML textarea value | original 4-item markup | original 4-item markup |
| `.grid` `display` | `block` | `block` |
| `grid-template-columns` | `none` | `none` |
| `gap` | `normal` | `normal` |
| Item boxes | byte-identical to baseline | identical to baseline |

`#reset` restores both the editor text and the exact baseline computed grid
geometry.

## Conclusion

The page is unmodified and behaves as documented. No source change is required;
the regression check (`tests/course/r56-t029.mjs`) guards the grid layout
change, the `#reset` restoration, and the absence of runtime errors.