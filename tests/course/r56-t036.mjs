import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const workDir = path.join(repoRoot, "work", "R56-T036");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".otf": "font/otf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(rootDir, safePath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function run() {
  fs.mkdirSync(workDir, { recursive: true });
  const { server, baseUrl } = await startServer(repoRoot);
  const browser = await chromium.launch();
  const pageErrors = [];
  const results = {
    task: "R56-T036",
    page: "font-features/font-kerning.html",
    toolVersions: {
      node: process.version,
      chromium: browser.version(),
    },
    inputs: {
      url: `${baseUrl}/font-features/font-kerning.html`,
      anchors: ["#code1", "#demo1_control", "#code2", "#demo2_control", "#reset"],
      code1Edit: '<div class="container container1"><p>Testing Kerning</p></div>',
      code2Edit: '<div class="container container2"><p>Testing Kern</p></div>',
      unsupportedStub: "CSS.supports('font-kerning'|'font-feature-settings') -> false",
    },
    baseline: {
      observedBeforeEdits: "No @supports rules or CSS.supports checks; #demo1_control and #demo2_control stayed enabled with no fallback message even when unsupported.",
    },
    checks: {},
  };

  try {
    // 1. Feature-present path
    const supportedContext = await browser.newContext();
    const page = await supportedContext.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/font-features/font-kerning.html`, { waitUntil: "networkidle" });

    await page.waitForSelector("#code1");
    await page.waitForSelector("#demo1_control");
    await page.waitForSelector("#code2");
    await page.waitForSelector("#demo2_control");

    const demo1Disabled = await page.isDisabled("#demo1_control");
    const demo2Disabled = await page.isDisabled("#demo2_control");
    assert.equal(demo1Disabled, false, "#demo1_control should be enabled when supported");
    assert.equal(demo2Disabled, false, "#demo2_control should be enabled when supported");

    const initialKerning = await page.$eval(".section1 .container1 p", (el) => getComputedStyle(el).fontKerning);
    assert.equal(initialKerning, "normal", "Expected initial font-kerning to be normal");

    await page.uncheck("#demo1_control");
    const toggledKerning = await page.$eval(".section1 .container1 p", (el) => getComputedStyle(el).fontKerning);
    assert.equal(toggledKerning, "none", "Expected font-kerning to become none when unchecked");

    const initialFeat = await page.$eval(".section2 .container2 p", (el) => getComputedStyle(el).fontFeatureSettings);
    assert.match(initialFeat, /"kern"/, "Expected initial font-feature-settings to include kern");

    await page.uncheck("#demo2_control");
    const toggledFeat = await page.$eval(".section2 .container2 p", (el) => getComputedStyle(el).fontFeatureSettings);
    assert.match(toggledFeat, /"kern"\s+0/, "Expected font-feature-settings to become '\"kern\" 0' when unchecked");

    await page.fill("#code1", '<div class="container container1"><p>Testing Kerning</p></div>');
    await page.fill("#code2", '<div class="container container2"><p>Testing Kern</p></div>');
    const editedCode1 = await page.textContent(".section1 .container1 p");
    const editedCode2 = await page.textContent(".section2 .container2 p");
    assert.equal(editedCode1, "Testing Kerning", "Expected #code1 input to update .section1");
    assert.equal(editedCode2, "Testing Kern", "Expected #code2 input to update .section2");

    await page.click("#reset");
    const resetKerning = await page.$eval(".section1 .container1 p", (el) => getComputedStyle(el).fontKerning);
    const resetText1 = await page.textContent(".section1 .container1 p");
    assert.equal(resetKerning, "normal", "Expected #reset to restore font-kerning: normal");
    assert.equal(resetText1, "Puffy Pangolins", "Expected #reset to restore #code1 text");

    await page.screenshot({ path: path.join(workDir, "supported.png"), fullPage: true });
    results.checks.featurePresent = {
      expected: "Controls enabled; font-kerning toggles normal/none; font-feature-settings toggles kern 1/0; #code1/#code2 live-update; reset restores",
      actual: { initialKerning, toggledKerning, initialFeat, toggledFeat, editedCode1, editedCode2, resetKerning, resetText1 },
      passed: true,
    };
    await supportedContext.close();

    // 2. Feature-absent path (stubbed CSS.supports returning false)
    const unsupportedContext = await browser.newContext();
    const fallbackPage = await unsupportedContext.newPage();
    fallbackPage.on("pageerror", (err) => pageErrors.push(err.message));

    await fallbackPage.addInitScript(() => {
      const origSupports = window.CSS && window.CSS.supports ? window.CSS.supports.bind(window.CSS) : () => false;
      window.CSS = window.CSS || {};
      window.CSS.supports = (prop, val) => {
        if (prop === "font-kerning" || prop === "font-feature-settings") {
          return false;
        }
        return origSupports(prop, val);
      };
    });

    await fallbackPage.goto(`${baseUrl}/font-features/font-kerning.html`, { waitUntil: "networkidle" });

    const d1Disabled = await fallbackPage.isDisabled("#demo1_control");
    const d2Disabled = await fallbackPage.isDisabled("#demo2_control");
    const d1SupportText = await fallbackPage.textContent("#demo1_support");
    const d2SupportText = await fallbackPage.textContent("#demo2_support");

    assert.equal(d1Disabled, true, "#demo1_control must be disabled when font-kerning is unsupported");
    assert.equal(d2Disabled, true, "#demo2_control must be disabled when font-feature-settings is unsupported");
    assert.match(d1SupportText, /Unsupported: font-kerning/, "Expected explicit fallback text for demo1");
    assert.match(d2SupportText, /Unsupported: font-feature-settings/, "Expected explicit fallback text for demo2");

    await fallbackPage.click("#reset");
    assert.equal(await fallbackPage.isDisabled("#demo1_control"), true, "#reset must keep #demo1_control disabled when unsupported");

    await fallbackPage.screenshot({ path: path.join(workDir, "unsupported.png"), fullPage: true });
    results.checks.featureAbsent = {
      expected: "Controls disabled and explicit fallback text shown when CSS.supports returns false",
      actual: { d1Disabled, d2Disabled, d1SupportText, d2SupportText },
      passed: true,
    };
    await unsupportedContext.close();

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    fs.writeFileSync(path.join(workDir, "evidence.json"), JSON.stringify(results, null, 2));
    console.log("R56-T036 PASS");
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T036 FAIL:", err);
  process.exit(1);
});
