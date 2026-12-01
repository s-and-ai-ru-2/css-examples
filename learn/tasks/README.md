# Learn tasks

Marked exercises from the Learn area. Each task directory holds the editable
example (`*.html`) plus a `marking.md` with the expected solution, and a
`-download.html` variant for offline work.

Directories: `backgrounds`, `box-model`, `cascade`, `flexbox`, `float`,
`grid`, `images`, `multicol`, `overflow`, `position`, `rwd`, `selectors`,
`sizing`, `tables`, `values`, `writing-modes`.

## `grid/grid1.html` — Grid task 1

The preview holds a `.grid` container with four `<div>` children (`One`–`Four`).
The editable CSS rule starts **empty**:

```css
.grid {

}
```

so the exercise is to add the grid declaration. The expected solution
(`grid/marking.md`) is:

```css
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 20px;
}
```

### Run it

Open the file directly in a browser:

```bash
open learn/tasks/grid/grid1.html
```

or serve the repository root with any static server (the page is served at
`/learn/tasks/grid/grid1.html`).

### Walkthrough of the controls

| Control | What it does |
| --- | --- |
| First textarea (`.playable-css`) | Editable CSS. On every `input` event its value is applied to the page's `<style class="editable">`, so layout changes apply live. |
| Second textarea (`.playable-html`) | Editable HTML fixture. On every `input` event the markup is re-rendered into the preview `<section>`. |
| `#reset` button (`#reset`) | Restores both textareas to the values captured at load time and re-renders, returning the page to its original state. |

With the empty rule the container is `display: block` and the four items stack
full-width in one column. Adding the solution above turns it into a grid: three
220px tracks with 20px gutters, items 1–3 on the first row and item 4 wrapped
onto a second row. `#reset` restores both the editor text and that exact
baseline geometry.

## Test

The check lives at [`tests/course/r56-t029.mjs`](../../tests/course/r56-t029.mjs)
(R56-T029). It starts its own static HTTP server on `127.0.0.1` with an
ephemeral port, waits for readiness, runs in a fresh Playwright (Chromium)
context, and asserts:

- the page loads with HTTP 200, title `Grid: task 1`, and `#reset`
  present/visible/enabled;
- the four labelled items render and the baseline layout is a single stacked
  column (`display: block`, no tracks);
- editing the CSS textarea to a real grid declaration changes the layout
  measurably (three tracks, 20px gap, items 1–3 sharing a row, item 4 wrapped);
- `#reset` restores both the editor text and the exact baseline computed grid
  geometry;
- no `pageerror`, no error-level console message, and no failed local request
  (`status >= 400`).

Run it from the repository root:

```bash
npm install                # once; installs playwright
npx playwright install chromium   # once, if the browser is missing
node tests/course/r56-t029.mjs    # or: npm run test:r56-t029
```

The check exits `0` on success and non-zero on any failure; the browser and
HTTP server are always closed. The target defaults to
`/learn/tasks/grid/grid1.html` and can be overridden with `TEST_TARGET_PATH`
(used to prove the check fails against a deliberately mutated fixture).

### Evidence

`work/R56-T029/` holds:

- `baseline.md` / `baseline.json` — the unmodified baseline capture;
- `01-baseline.png`, `02-modified.png`, `03-reset.png` — screenshots from the
  passing run;
- `mutated-grid1.html` — temporary fixture with the `#reset` listener removed;
- `mutation-failure-output.txt` — the failing run (exit `1`) against that fixture;
- `pass-output.txt` and `results.md` — the passing run (exit `0`) and its summary.