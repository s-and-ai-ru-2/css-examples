# Baseline Behavior — `learn/values-units/calc.html`

Inspected `learn/values-units/calc.html`, `learn/styles.css`, and `learn/playable.js` prior to any changes.

## Observations

1. **Interactive controls:** The page is an interactive editable example (not a static demo), containing:
   - `textarea.playable.playable-css`
   - `textarea.playable.playable-html`
   - `input#reset[type="button"][value="Reset"]`
2. **Initial layout:** `.wrapper` is `400px` wide; `.box` uses `width: calc(20% + 100px)` which resolves to `180px` wide with text `"My width is calculated."`.
3. **Keyboard Tab traversal:** `Tab` visits `.playable-css` -> `.playable-html` -> `#reset` in DOM order with no positive `tabindex` attributes (`tabindex` is `null` on all controls).
4. **Keyboard activation:** Typing in `.playable-css` and `.playable-html` updates `.preview` via `input` listeners in `learn/playable.js`. Pressing `Enter` on `#reset` restores the original CSS, HTML, and `180px` `.box` width.
5. **Gaps identified:**
   - Both `<textarea>` controls lacked accessible labels (`aria-label` or `<label>`), leaving keyboard/screen-reader users without a control name when tabbing between CSS and HTML editors.
   - Focus styling relied solely on browser UA default (`1px auto rgb(0, 95, 204)`) with no explicit `:focus-visible` rule.

## Changes Applied

- Added `aria-label="CSS code"` and `aria-label="HTML code"` to the two `<textarea>` controls in `learn/values-units/calc.html`.
- Added explicit `.playable:focus-visible, #reset:focus-visible { outline: 3px solid #005fcc; outline-offset: 2px; }` in the non-editable `<style>` block of `learn/values-units/calc.html` without altering the demonstrated `calc()` CSS rules.
- Added `learn/values-units/README.md` with local serve and Playwright test instructions.
