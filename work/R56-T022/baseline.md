# Baseline Observations — `houdini/css_painting_api/example-boxbg.html`

Inspected `houdini/css_painting_api/example-boxbg.html` and `houdini/css_painting_api/boxbg.js`.

## Observations

1. **Main content region:** `<body>` contains a single `<ul>` with 18 `<li>` elements (`item 1` through `item 17`, followed by `item`).
2. **Viewport configuration:** `<meta name="viewport" content="width=device-width" />` is present.
3. **Houdini Paint Worklet:** `CSS.paintWorklet.addModule("boxbg.js")` loads `boxbg.js`, painting a horizontal bar (`size.width * 0.4 - props.get("--widthSubtractor")`) behind each `<li>` using `--boxColor` and `--widthSubtractor`.
4. **Mobile (`360x800`) baseline:**
   - `document.documentElement.scrollWidth` = `360` (`<= 360`), `document.body.scrollWidth` = `344`.
   - Zero clipped or overflowing `<li>` items (`ul` width `344px`).
   - All 18 items remain stacked vertically in exact DOM order.
5. **Desktop (`1280x800`) baseline:**
   - `document.documentElement.scrollWidth` = `1280` (`<= 1280`), `document.body.scrollWidth` = `1264`.
   - Zero clipped or overflowing `<li>` items (`ul` width `1264px`).
   - All 18 items remain stacked vertically in exact DOM order.
6. **Conclusion:** The existing responsive layout is already defect-free at both widths (and has no intentional horizontal scroll containers). No source HTML/CSS/JS workaround was manufactured; added regression coverage in `tests/course/r56-t022.mjs` and documentation in `houdini/css_painting_api/README.md`.
