import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const screenshotDir = path.join(repoRoot, "work/R56-T025/screenshots");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(repoRoot, safePath === "/" ? "index.html" : safePath);

    if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function attachErrorCollectors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
      httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return { pageErrors, consoleErrors, httpErrors };
}

async function run() {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const elementCss = fs.readFileSync(path.join(repoRoot, "editable-samples/pages/font/css/element.css"), "utf8");
  assert.ok(elementCss.includes("@supports"), "element.css must include an @supports rule with fallback styling");

  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch();

  try {
    // 1. Supported-feature path
    const supportedContext = await browser.newContext({ viewport: { width: 960, height: 700 } });
    const supportedPage = await supportedContext.newPage();
    const supportedErrors = attachErrorCollectors(supportedPage);

    await supportedPage.goto(`${baseUrl}/editable-samples/pages/font/index.html`, { waitUntil: "networkidle" });

    const supportedInitial = await supportedPage.evaluate(() => {
      const el = document.getElementById("example-element");
      const cs = getComputedStyle(el);
      const output = document.getElementById("output");
      const status = document.getElementById("feature-status");
      const reset = document.getElementById("reset");
      return {
        hasEditor: Boolean(document.getElementById("editor")),
        hasEditorContent: Boolean(document.getElementById("editor-content")),
        hasReset: Boolean(reset),
        hasOutput: Boolean(output),
        featureSupportedAttr: output?.dataset.featureSupported,
        statusHidden: status?.hidden,
        resetHidden: reset?.classList.contains("hidden"),
        resetDisabled: reset?.disabled,
        fontStyle: cs.fontStyle,
        fontSize: cs.fontSize,
        fontFamily: cs.fontFamily,
      };
    });

    assert.equal(supportedInitial.hasEditor, true);
    assert.equal(supportedInitial.hasEditorContent, true);
    assert.equal(supportedInitial.hasReset, true);
    assert.equal(supportedInitial.hasOutput, true);
    assert.equal(supportedInitial.featureSupportedAttr, "true");
    assert.equal(supportedInitial.statusHidden, true);
    assert.equal(supportedInitial.resetHidden, true);
    assert.equal(supportedInitial.resetDisabled, false);
    assert.equal(supportedInitial.fontStyle, "italic");
    assert.equal(supportedInitial.fontSize, "24px");
    assert.ok(supportedInitial.fontFamily.toLowerCase().includes("cursive"));
    await supportedPage.screenshot({ path: path.join(screenshotDir, "01-supported-initial.png"), fullPage: true });

    // Edit with a supported font declaration
    await supportedPage.evaluate(() => {
      window.cmEditor.doc.setValue("font: bold 20px sans-serif;\n");
    });
    const afterSupportedEdit = await supportedPage.evaluate(() => {
      const el = document.getElementById("example-element");
      const cs = getComputedStyle(el);
      return {
        featureSupportedAttr: document.getElementById("output")?.dataset.featureSupported,
        statusHidden: document.getElementById("feature-status")?.hidden,
        resetHidden: document.getElementById("reset")?.classList.contains("hidden"),
        fontWeight: cs.fontWeight,
        fontSize: cs.fontSize,
        fontFamily: cs.fontFamily,
      };
    });
    assert.equal(afterSupportedEdit.featureSupportedAttr, "true");
    assert.equal(afterSupportedEdit.statusHidden, true);
    assert.equal(afterSupportedEdit.resetHidden, false);
    assert.equal(afterSupportedEdit.fontWeight, "700");
    assert.equal(afterSupportedEdit.fontSize, "20px");

    // Enter an unsupported CSS declaration in the supported browser
    await supportedPage.evaluate(() => {
      window.cmEditor.doc.setValue("font: 1.5em;\n");
    });
    const afterInvalidDecl = await supportedPage.evaluate(() => ({
      featureSupportedAttr: document.getElementById("output")?.dataset.featureSupported,
      statusHidden: document.getElementById("feature-status")?.hidden,
      statusText: document.getElementById("feature-status")?.textContent?.trim(),
      resetDisabled: document.getElementById("reset")?.disabled,
    }));
    assert.equal(afterInvalidDecl.featureSupportedAttr, "false");
    assert.equal(afterInvalidDecl.statusHidden, false);
    assert.ok(afterInvalidDecl.statusText.includes("Unsupported CSS declaration"));
    assert.equal(afterInvalidDecl.resetDisabled, false);
    await supportedPage.screenshot({ path: path.join(screenshotDir, "02-unsupported-declaration.png"), fullPage: true });

    // Click #reset to recover
    await supportedPage.locator("#reset").click();
    const afterReset = await supportedPage.evaluate(() => ({
      featureSupportedAttr: document.getElementById("output")?.dataset.featureSupported,
      statusHidden: document.getElementById("feature-status")?.hidden,
      resetHidden: document.getElementById("reset")?.classList.contains("hidden"),
      editorValue: window.cmEditor.doc.getValue(),
    }));
    assert.equal(afterReset.featureSupportedAttr, "true");
    assert.equal(afterReset.statusHidden, true);
    assert.equal(afterReset.resetHidden, true);
    assert.ok(afterReset.editorValue.includes("font: italic 1.5em cursive;"));

    assert.deepEqual(supportedErrors.pageErrors, [], `Supported path page errors: ${supportedErrors.pageErrors.join("; ")}`);
    assert.deepEqual(supportedErrors.consoleErrors, [], `Supported path console errors: ${supportedErrors.consoleErrors.join("; ")}`);
    assert.deepEqual(supportedErrors.httpErrors, [], `Supported path HTTP errors: ${supportedErrors.httpErrors.join("; ")}`);
    await supportedContext.close();

    // 2. Unsupported-feature path (stubbed CSS.supports returning false)
    const unsupportedContext = await browser.newContext({ viewport: { width: 960, height: 700 } });
    const unsupportedPage = await unsupportedContext.newPage();
    const unsupportedErrors = attachErrorCollectors(unsupportedPage);

    await unsupportedPage.addInitScript(() => {
      if (typeof CSS !== "undefined") {
        CSS.supports = () => false;
      }
    });

    await unsupportedPage.goto(`${baseUrl}/editable-samples/pages/font/index.html`, { waitUntil: "networkidle" });

    const unsupportedState = await unsupportedPage.evaluate(() => {
      const el = document.getElementById("example-element");
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        featureSupportedAttr: document.getElementById("output")?.dataset.featureSupported,
        statusHidden: document.getElementById("feature-status")?.hidden,
        statusText: document.getElementById("feature-status")?.textContent?.trim(),
        resetDisabled: document.getElementById("reset")?.disabled,
        editorContentDisabled: document.getElementById("editor-content")?.disabled,
        cmReadOnly: window.cmEditor?.getOption("readOnly"),
        inlineCssText: el.style.cssText,
        fallbackFontStyle: cs.fontStyle,
        fallbackFontSize: cs.fontSize,
        rectWidth: rect.width,
        rectHeight: rect.height,
      };
    });

    assert.equal(unsupportedState.featureSupportedAttr, "false");
    assert.equal(unsupportedState.statusHidden, false, "Unsupported path must show #feature-status");
    assert.ok(unsupportedState.statusText.includes("Unsupported browser feature"), "Fallback banner must communicate unsupported feature explicitly");
    assert.equal(unsupportedState.resetDisabled, true, "Unsupported path must disable #reset");
    assert.equal(unsupportedState.editorContentDisabled, true, "Unsupported path must disable #editor-content");
    assert.equal(unsupportedState.cmReadOnly, "nocursor", "Unsupported path must make CodeMirror read-only");
    assert.equal(unsupportedState.inlineCssText, "", "Unsupported path must not force inline CSS override");
    assert.equal(unsupportedState.fallbackFontStyle, "italic", "CSS fallback longhand font-style must apply");
    assert.equal(unsupportedState.fallbackFontSize, "24px", "CSS fallback longhand font-size must apply");
    assert.ok(unsupportedState.rectWidth > 0 && unsupportedState.rectHeight > 0, "Output text must remain visible");

    await unsupportedPage.screenshot({ path: path.join(screenshotDir, "03-stubbed-unsupported-feature.png"), fullPage: true });

    assert.deepEqual(unsupportedErrors.pageErrors, [], `Unsupported path page errors: ${unsupportedErrors.pageErrors.join("; ")}`);
    assert.deepEqual(unsupportedErrors.consoleErrors, [], `Unsupported path console errors: ${unsupportedErrors.consoleErrors.join("; ")}`);
    assert.deepEqual(unsupportedErrors.httpErrors, [], `Unsupported path HTTP errors: ${unsupportedErrors.httpErrors.join("; ")}`);
    await unsupportedContext.close();

    console.log("R56-T025 PASSED:", {
      supportedInitial: {
        featureSupported: supportedInitial.featureSupportedAttr,
        fontStyle: supportedInitial.fontStyle,
        fontSize: supportedInitial.fontSize,
      },
      invalidDeclMessage: afterInvalidDecl.statusText,
      unsupportedStub: {
        featureSupported: unsupportedState.featureSupportedAttr,
        resetDisabled: unsupportedState.resetDisabled,
        editorDisabled: unsupportedState.editorContentDisabled,
        cmReadOnly: unsupportedState.cmReadOnly,
        statusText: unsupportedState.statusText,
      },
    });
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T025 FAILED:", err);
  process.exitCode = 1;
});
