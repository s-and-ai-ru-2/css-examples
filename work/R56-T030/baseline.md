# R56-T030 baseline — `grid/subgrid/gap.html`

Deterministic baseline capture taken before writing the regression check.

## Environment

| Item | Value |
| --- | --- |
| Node.js | `v22.23.1` |
| Playwright | `1.65.1` (Chromium, headless) |
| Page | `/grid/subgrid/gap.html` (served from the repository root over `127.0.0.1`, ephemeral port) |
| Capture date | 2026-12-01 |

Raw capture: `work/R56-T030/baseline.json`.

## Locked fixture settings

Both baseline passes used identical, locked context options:

| Setting | Value |
| --- | --- |
| `viewport` | `{ width: 1280, height: 800 }` |
| `deviceScaleFactor` | `1` |
| `locale` | `en-US` |
| `timezoneId` | `UTC` |
| `colorScheme` | `light` |
| `reducedMotion` | `reduce` |
| Font readiness | `await page.evaluate(() => document.fonts.ready)` before measuring |
| Network guard | `context.route('**/*')` — local `http://127.0.0.1:<port>/...` allowed, everything else aborted |

## External dependencies

`gap.html` references exactly two local assets and nothing else:

```
GET /grid/subgrid/gap.html      -> 200 (document)
GET /grid/styles.css            -> 200 (stylesheet)
GET /grid/playable.js           -> 200 (script)
```

No external URLs, web fonts, images, `Date.now`/`Math.random` usage, or timers
are present in `gap.html`, `grid/styles.css` or `grid/playable.js`, so no
clock/randomness stubbing is required. The route guard recorded **zero**
external requests in both passes.

## Recorded inputs and results

### 1. Initial load (locked viewport, fonts ready)

| Check | Expected | Actual |
| --- | --- | --- |
| HTTP status | 200 | 200 |
| `#reset` value / visible | `Reset` / true | `Reset` / true |
| Preview DOM | `.grid > .item > (.subitem, .subitem2)` | identical |
| `.grid` `display` | `grid` | `grid` |
| `.grid` `grid-template-columns` | nine `1fr` tracks | `56.6562px 56.6719px 56.6719px 56.6562px 56.6562px 56.6562px 56.6562px 56.6562px 56.6562px` |
| `.grid` `grid-template-rows` | four `minmax(100px, auto)` rows | `100px 100px 100px 100px` |
| `.grid` `row-gap` / `column-gap` | `20px` / `20px` | `20px` / `20px` |
| `.grid` box (document-relative) | 674 × 464 at (11, 11) | 674 × 464 at (11, 11) |
| `.item` `display` | `grid` | `grid` |
| `.item` `grid-template-columns` | `subgrid` | `subgrid [] [] [] [] [] []` |
| `.item` `grid-template-rows` | `subgrid` | `subgrid [] [] []` |
| `.item` box (document-relative) | 363.34 × 220 at (89.66, 133) | 363.34 × 220 at (89.66, 133) |
| Sub-items | 2 | 2 |
| Console errors / page errors / failed responses | 0 / 0 / 0 | 0 / 0 / 0 |

### 2. Interaction and `#reset`

Input: append `.grid { outline: 3px solid magenta; }` to the CSS textarea.

| Check | Expected | Actual |
| --- | --- | --- |
| Live CSS edit | outline magenta, 3px | `rgb(255, 0, 255)` / `3px` |
| After `#reset` | exact initial snapshot | identical (`resetRestoresInitial: true`) |

Note: `#reset` sits below the 800px fold, so clicking it scrolls the page.
Bounding boxes are therefore measured **document-relative**
(`rect + window.scrollX/scrollY`); with viewport-relative rects the same page
would report `y: 11` before the click and `y: -294` after it.

### 3. Cross-context determinism

Two independent fresh contexts (`context-1`, `context-2`) produced
**byte-identical** snapshots:

| Comparison | Result |
| --- | --- |
| `context-1` initial vs `context-2` initial | identical |
| `context-1` after-reset vs `context-2` after-reset | identical |
| `context-1` edited outline vs `context-2` edited outline | identical |

## Conclusion

The page is deterministic under the locked fixture settings and needs no source
change. The regression check (`tests/course/r56-t030.mjs`) reproduces this
setup and asserts `deepStrictEqual` between two fresh contexts.