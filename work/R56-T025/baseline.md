# Identified Feature & Baseline Behavior — `editable-samples/pages/font/index.html`

Inspected `editable-samples/pages/font/index.html`, `editable-samples/css/editable.css`, `editable-samples/pages/font/css/element.css`, `editable-samples/pages/font/js/font.js`, and `editable-samples/js/editable.js`.

## Identified Browser Feature

- **CSS `font` shorthand property** (`font: italic 1.5em cursive;`) evaluated via `@supports` in CSS and `CSS.supports()` in JavaScript, applied interactively from `#editor` (`#editor-content` / CodeMirror) to `#example-element` inside `#output`, with `#reset` restoring `cmInitContent`.

## Baseline Observations

1. **Supported path:** On load, `editable.js` initializes CodeMirror on `#editor-content` and applies `cmEditor.doc.getValue()` to `#example-element.style.cssText`, rendering `italic 24px cursive`. `#reset` starts hidden (`class="hidden"`) until edits occur.
2. **Gaps identified:**
   - `editable-samples/pages/font/css/element.css` had no `@supports` rule and no longhand fallback typography (`font-family`, `font-size`, `font-style`) for `#example-element`.
   - `editable-samples/pages/font/index.html` and `js/font.js` provided no feature-support check or user-visible fallback status (`#feature-status`) when `CSS.supports` reports the `font` feature or a typed declaration as unsupported.
   - When `CodeMirror` is missing/blocked, `editable.js` throws `CodeMirror is not defined` (documented in `baseline.md` as external shared script behavior outside `editable-samples/pages`).

## Changes Applied (scoped to `editable-samples/pages/font/`)

- Added longhand fallback typography and `@supports (font: italic 1.5em cursive)` plus `.feature-status` styling to `editable-samples/pages/font/css/element.css`.
- Added accessible `#feature-status` (`role="status" aria-live="polite" hidden`), `aria-label` on `#editor-content`, and `data-feature-supported="true"` on `#output` in `editable-samples/pages/font/index.html`.
- Added `CSS.supports()` feature-detection and invalid-declaration checking in `editable-samples/pages/font/js/font.js` (registering its `load` handler inside `DOMContentLoaded` so it runs after `editable.js`'s `applyCode()`). When unsupported, it disables `#reset` and `#editor-content`, sets CodeMirror `readOnly: "nocursor"`, clears inline `style.cssText` so CSS fallback applies, and renders an explicit message in `#feature-status`.
- Added `editable-samples/pages/font/README.md`.
