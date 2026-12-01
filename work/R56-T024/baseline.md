# Baseline Behavior — `box-alignment/flexbox/gap.html`

Inspected `box-alignment/flexbox/gap.html` (inline CSS and inline `<script>`).

## Observations

1. **Anchors:**
   - `#code` (`textarea#code.playable-html`) edits the flexbox markup inside `<section>`.
   - `.playable-css` edits `<style class="editable">`.
   - `#reset` (`input#reset[type="button"][value="Reset"]`) restores initial CSS and HTML and invokes `fillCode()`.
2. **Listeners and Timers:**
   - Exactly 4 listeners are registered once at parse time: `reset` (`click`), `code` (`input`), `playable-css` (`input`), and `window` (`load`).
   - `0` timers (`setTimeout` / `setInterval`) are created.
   - `fillCode()` replaces `editable.innerHTML` and `section.innerHTML` directly without attaching listeners or timers.
3. **Baseline layout:** `<section>` contains 1 `.box` with 6 `<div>` children (`One`..`Six`), `row-gap: 10px`, `column-gap: 38.4px` (`2em`).
4. **Conclusion:** The page's DOM lifecycle and repeated initialization behavior are already clean and idempotent. No source workaround was manufactured; added Playwright regression `tests/course/r56-t024.mjs` and `box-alignment/flexbox/README.md`.
