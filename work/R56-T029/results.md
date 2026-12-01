# R56-T029 results — `learn/tasks/grid/grid1.html`

## Summary

| Run | Command | Exit code | Result |
| --- | --- | --- | --- |
| Mutated fixture | `TEST_TARGET_PATH=/work/R56-T029/mutated-grid1.html node tests/course/r56-t029.mjs` | `1` | Fails as intended (see below) |
| Clean application | `node tests/course/r56-t029.mjs` | `0` | All checks passed |

Raw output: `mutation-failure-output.txt` and `pass-output.txt`.

## Deliberate mutation

`work/R56-T029/mutated-grid1.html` is a copy of `learn/tasks/grid/grid1.html`
with exactly one behaviour broken: the `#reset` click listener is missing. Its
asset references are absolute (`/learn/tasks/styles.css`,
`/learn/tasks/playable.js`) so the page still loads cleanly — the check
therefore fails for the intended behavioural reason, not because of a missing
resource.

Failure message:

```
AssertionError [ERR_ASSERTION]: #reset should restore the CSS textarea to its original value
+ actual   '.grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr;\n  gap: 20px;\n}'
- expected '.grid {\n\n}\n'
```

This is precisely the guarded behaviour: without the `#reset` listener the
editor text (and the grid geometry) is not restored.

## Clean run

```
static server ready: http://127.0.0.1:<port>/learn/tasks/grid/grid1.html
R56-T029: all checks passed
```

Exit code `0`. The run asserts, in order:

1. HTTP 200, title `Grid: task 1`, `#reset` present/visible/enabled;
2. the four items `One`–`Four` render, and the baseline (empty `.grid {}` rule)
   is `display: block` with the items stacked in a single column;
3. editing the CSS textarea to
   `display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px;`
   produces three 220px tracks with a 20px gap, items 1–3 on one row and item 4
   wrapped to a second row — a measurable layout change;
4. `#reset` restores both the editor text and the **exact** baseline geometry
   (`deepEqual` on the measured boxes);
5. no `pageerror`, no error-level console message, and no failed local request
   (`status >= 400`).

Screenshots `01-baseline.png`, `02-modified.png` and `03-reset.png` are written
to `work/R56-T029/`; `01-baseline.png` and `03-reset.png` are byte-identical,
confirming the reset restored the original rendering.

## Source integrity

```
$ git diff learn/tasks/grid/grid1.html
(no output)
```

`learn/tasks/grid/grid1.html` is completely unmodified.