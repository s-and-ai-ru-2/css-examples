# Test Inputs — `tests/course/r56-t025.mjs`

1. **CSS `@supports` Static Verification:** Verify `editable-samples/pages/font/css/element.css` contains an `@supports` rule with documented fallback properties.
2. **Supported-Feature Path (`960x700`):**
   - Load `editable-samples/pages/font/index.html` in a fresh Chromium context.
   - Verify `#editor`, `#editor-content`, `#reset`, `#output`, and `#example-element` (`font: italic 24px cursive`), `#output[data-feature-supported="true"]`, and hidden `#feature-status`.
   - Set CodeMirror value to `font: bold 20px sans-serif;\n` -> verify `#example-element` updates (`700`, `20px`) and `#reset` reveals.
   - Set CodeMirror value to unsupported declaration `font: 1.5em;\n` -> verify `#feature-status` becomes visible with `"Unsupported CSS declaration: \"font: 1.5em\"..."` while `#reset` stays enabled.
   - Click `#reset` -> verify recovery to `font: italic 1.5em cursive;` and hidden `#feature-status`.
3. **Unsupported-Feature Path (`960x700` with `CSS.supports` stub):**
   - Fresh Chromium context with `addInitScript` overriding `CSS.supports = () => false`.
   - Load `editable-samples/pages/font/index.html`.
   - Verify `#output[data-feature-supported="false"]`, visible `#feature-status` (`"Unsupported browser feature..."`), `#reset.disabled === true`, `#editor-content.disabled === true`, CodeMirror `readOnly === "nocursor"`, cleared inline `style.cssText`, and readable longhand CSS fallback (`italic`, `24px`).
