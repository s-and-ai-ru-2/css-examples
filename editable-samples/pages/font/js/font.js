var cmInitContent = "font: italic 1.5em cursive;\n\n";

(function () {
  function parseDeclarations(cssText) {
    return cssText
      .split(";")
      .map(function (part) {
        return part.trim();
      })
      .filter(Boolean)
      .map(function (decl) {
        var colonIndex = decl.indexOf(":");
        if (colonIndex === -1) {
          return { raw: decl, prop: "", val: "" };
        }
        return {
          raw: decl,
          prop: decl.slice(0, colonIndex).trim(),
          val: decl.slice(colonIndex + 1).trim(),
        };
      });
  }

  function supportsCssFeature(prop, val) {
    if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
      return false;
    }
    try {
      return CSS.supports(prop, val);
    } catch {
      return false;
    }
  }

  function evaluateFeatureSupport() {
    var statusEl = document.getElementById("feature-status");
    var outputEl = document.getElementById("output");
    var exampleEl = document.getElementById("example-element");
    var resetBtn = document.getElementById("reset");
    var editorTextarea = document.getElementById("editor-content");
    if (!statusEl || !outputEl || !exampleEl) {
      return;
    }

    var baselineSupported = supportsCssFeature("font", "italic 1.5em cursive");
    if (!baselineSupported) {
      exampleEl.style.cssText = "";
      outputEl.dataset.featureSupported = "false";
      statusEl.textContent =
        "Unsupported browser feature: CSS font shorthand or CSS.supports() is unavailable. Displaying fallback typography.";
      statusEl.hidden = false;
      if (resetBtn) {
        resetBtn.disabled = true;
      }
      if (editorTextarea) {
        editorTextarea.disabled = true;
      }
      if (typeof cmEditor !== "undefined" && cmEditor) {
        cmEditor.setOption("readOnly", "nocursor");
      }
      return;
    }

    var currentCode =
      typeof cmEditor !== "undefined" && cmEditor
        ? cmEditor.doc.getValue()
        : editorTextarea
          ? editorTextarea.value
          : cmInitContent;

    var declarations = parseDeclarations(currentCode);
    var unsupportedDecl = declarations.find(function (d) {
      return !d.prop || !d.val || !supportsCssFeature(d.prop, d.val);
    });

    if (resetBtn) {
      resetBtn.disabled = false;
    }
    if (editorTextarea) {
      editorTextarea.disabled = false;
    }
    if (typeof cmEditor !== "undefined" && cmEditor) {
      cmEditor.setOption("readOnly", false);
    }

    if (unsupportedDecl) {
      outputEl.dataset.featureSupported = "false";
      statusEl.textContent =
        'Unsupported CSS declaration: "' +
        unsupportedDecl.raw +
        '" is not supported by this browser. Displaying fallback styling.';
      statusEl.hidden = false;
      return;
    }

    outputEl.dataset.featureSupported = "true";
    statusEl.textContent = "";
    statusEl.hidden = true;
  }

  window.addEventListener("DOMContentLoaded", function () {
    var resetBtn = document.getElementById("reset");
    if (typeof cmEditor !== "undefined" && cmEditor) {
      cmEditor.on("change", evaluateFeatureSupport);
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", evaluateFeatureSupport);
    }
    window.addEventListener("load", evaluateFeatureSupport);
  });
})();
