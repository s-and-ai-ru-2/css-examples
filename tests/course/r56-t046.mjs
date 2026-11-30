// R56-T046 — Publish a tested walkthrough: editable-samples/css
//
// Page: editable-samples/pages/font/index.html
// Entry point: serve the repository root over local HTTP and open
//   /editable-samples/pages/font/index.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r56-t046.mjs
//
// Walkthrough (one complete interaction, with expected results):
//   1. The page loads with the CodeMirror editor holding
//      "font: italic 1.5em cursive;" and the sample text in #output
//      rendered italic, 24px, cursive. The Reset button is hidden.
//   2. Editing the CSS to "font: normal 2em serif;" applies it live:
//      the sample becomes normal, 32px, serif, and Reset appears.
//   3. Clicking Reset restores "font: italic 1.5em cursive;",
//      the sample is italic / 24px / cursive again, and Reset hides.
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// the page already behaves as described, so this file is a regression
// test plus the walkthrough above — no defect was manufactured and
// no source file was changed for this task.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R56-T046");
const pagePath = "/editable-samples/pages/font/index.html";

const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
};

const results = [];
function check(name, actual, expected) {
  const pass = actual === expected;
  results.push({ name, actual, expected, pass });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  return pass;
}

let failures = 0;
let server;
let browser;
try {
  fs.mkdirSync(workDir, { recursive: true });

  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
    const file = path.resolve(repoRoot, urlPath === "" ? "index.html" : urlPath);
    if (!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });

  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForSelector(".CodeMirror", { timeout: 10000 });
  await page.waitForTimeout(500);

  // Rendered DOM: the anchors named in the task all exist.
  if (!check("#editor is visible", await page.isVisible("#editor"), true)) failures++;
  if (!check("#output is visible", await page.isVisible("#output"), true)) failures++;
  if (!check("#editor-content holds the initial CSS", (await page.inputValue("#editor-content")).trim(), "font: italic 1.5em cursive;")) failures++;
  if (!check("#example-element text is present", (await page.textContent("#example-element")).includes("London. Michaelmas term"), true)) failures++;

  const styleOf = () =>
    page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById("example-element"));
      return { fontStyle: cs.fontStyle, fontSize: cs.fontSize, fontFamily: cs.fontFamily };
    });

  // Baseline: initial CSS applied on load.
  const before = await styleOf();
  if (!check("baseline font-style is italic", before.fontStyle, "italic")) failures++;
  if (!check("baseline font-size is 24px (1.5em)", before.fontSize, "24px")) failures++;
  if (!check("baseline font-family is cursive", before.fontFamily, "cursive")) failures++;
  if (!check("Reset is hidden before any edit", await page.evaluate(() => document.getElementById("reset").classList.contains("hidden")), true)) failures++;
  await page.screenshot({ path: path.join(workDir, "baseline.png") });

  // Interaction: edit the CSS in the CodeMirror editor.
  const editorReady = await page.evaluate(() => {
    const el = document.querySelector(".CodeMirror");
    return !!(el && el.CodeMirror && typeof el.CodeMirror.setValue === "function");
  });
  if (!check("CodeMirror editor is ready", editorReady, true)) failures++;
  await page.evaluate(() => {
    document.querySelector(".CodeMirror").CodeMirror.setValue("font: normal 2em serif;\n");
  });
  await page.waitForTimeout(500);
  const changed = await styleOf();
  if (!check("edited font-style is normal", changed.fontStyle, "normal")) failures++;
  if (!check("edited font-size is 32px (2em)", changed.fontSize, "32px")) failures++;
  if (!check("edited font-family is serif", changed.fontFamily, "serif")) failures++;
  if (!check("Reset appears after an edit", await page.evaluate(() => document.getElementById("reset").classList.contains("hidden")), false)) failures++;
  await page.screenshot({ path: path.join(workDir, "edited.png") });

  // Interaction: Reset restores the original CSS.
  await page.click("#reset");
  await page.waitForTimeout(500);
  const afterReset = await styleOf();
  if (!check("after Reset font-style is italic again", afterReset.fontStyle, "italic")) failures++;
  if (!check("after Reset font-size is 24px again", afterReset.fontSize, "24px")) failures++;
  if (!check("after Reset font-family is cursive again", afterReset.fontFamily, "cursive")) failures++;
  if (!check("Reset hides again after Reset", await page.evaluate(() => document.getElementById("reset").classList.contains("hidden")), true)) failures++;
  await page.screenshot({ path: path.join(workDir, "after-reset.png") });

  if (pageErrors.length > 0) {
    failures++;
    console.log(`FAIL unexpected page errors: ${JSON.stringify(pageErrors)}`);
    results.push({ name: "no unexpected page errors", actual: pageErrors, expected: [], pass: false });
  } else {
    console.log("PASS no unexpected page errors");
    results.push({ name: "no unexpected page errors", actual: [], expected: [], pass: true });
  }
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R56-T046",
  page: pagePath,
  command: "node tests/course/r56-t046.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "Page already behaved as documented; regression test only, no source change.",
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R56-T046 evidence\n\nPage: \`editable-samples/pages/font/index.html\`\nRun: \`node tests/course/r56-t046.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nBaseline: the page already behaved as documented, so the test is a\nregression test — no source file was changed.\n\nWalkthrough: load the page (italic, 24px, cursive, Reset hidden) ->\nedit the CSS to "font: normal 2em serif;" (normal, 32px, serif,\nReset shown) -> click Reset (italic, 24px, cursive, Reset hidden).\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the baseline / edited / after-reset screenshots.\n`
);
console.log(report.passed ? "R56-T046: PASS" : "R56-T046: FAIL");
process.exit(report.passed ? 0 : 1);
