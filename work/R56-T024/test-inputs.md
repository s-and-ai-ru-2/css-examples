# Test Inputs — `tests/course/r56-t024.mjs`

1. **Instrumentation:** `addInitScript` wraps `EventTarget.prototype.addEventListener`, `setTimeout`, `clearTimeout`, and `setInterval`; `MutationObserver` watches `<section>` and `<style class="editable">`.
2. **Cycle 1 (Initial Interaction):**
   - Fill `.playable-css` with `row-gap: 20px; column-gap: 30px;`.
   - Fill `#code` with `<div class="box"><div>Alpha</div><div>Beta</div></div>`.
   - Click `#reset`.
3. **Cycle 2 (Repeated Initialization & Interaction):**
   - Dispatch `window` `load` event twice.
   - Fill `.playable-css` with `row-gap: 16px; column-gap: 24px;`.
   - Fill `#code` with `<div class="box"><div>First</div><div>Second</div><div>Third</div></div>`.
   - Click `#reset`.
4. **Cleanup Verification:**
   - Register an isolated test-harness `click` listener on `#reset` and a `setTimeout` timer, disconnect/remove them, and verify `0` remaining test listeners, `0` test timers, and `0` page timers.
