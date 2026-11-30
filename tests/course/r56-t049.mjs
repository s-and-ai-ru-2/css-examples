// R56-T049 — Catch a plausible UI regression: learn/writing-modes
//
// Page: learn/writing-modes/float.html
// Entry point: serve the repository root over local HTTP and open
//   /learn/writing-modes/float.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r56-t049.mjs
//
// Main visible behaviour (recorded 30 Nov 2026, Chromium via
// Playwright 1.49.1): the preview box is 200px inline-size in
// horizontal-tb writing mode, and the star image floats
// inline-start with a 10px margin on the inline-end and block-end.
// The two textareas are live editors (playable.js re-renders the
// preview on every input); #reset restores both textareas to their
// original values and re-renders the preview.
//
// What the test checks:
//   * the correct page passes: box inline-size, writing-mode, image
//     float and margins, and the Reset button is present;
//   * a deliberate break is detected: changing the editable CSS so
//     the image floats none makes the preview's image float none —
//     the assertion distinguishes the broken state from the
//     correct one;
//   * Reset restores the correct state (float inline-start,
//     horizontal-tb, original textarea contents), so the final
//     application contains no mutation.
//
// No source file was changed for this task — the break is made only
// at runtime, through the page's own editor, and undone with Reset.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R56-T049");
const pagePath = "/learn/writing-modes/float.html";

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
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });

  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForTimeout(500);

  const stateOf = () =>
    page.evaluate(() => {
      const box = document.querySelector(".preview .box");
      const img = document.querySelector(".preview img");
      const bcs = getComputedStyle(box);
      const ics = getComputedStyle(img);
      return {
        boxInlineSize: bcs.inlineSize,
        boxWritingMode: bcs.writingMode,
        imgFloat: ics.cssFloat,
        imgMarginInlineEnd: ics.marginInlineEnd,
        imgMarginBlockEnd: ics.marginBlockEnd,
        cssText: document.querySelector(".playable-css").value,
        htmlText: document.querySelector(".playable-html").value,
      };
    });

  // Correct state.
  if (!check("#reset is present", await page.evaluate(() => !!document.getElementById("reset")), true)) failures++;
  const correct = await stateOf();
  if (!check("correct: box inline-size is 200px", correct.boxInlineSize, "200px")) failures++;
  if (!check("correct: box writing-mode is horizontal-tb", correct.boxWritingMode, "horizontal-tb")) failures++;
  if (!check("correct: image floats inline-start", correct.imgFloat, "inline-start")) failures++;
  if (!check("correct: image margin-inline-end is 10px", correct.imgMarginInlineEnd, "10px")) failures++;
  if (!check("correct: image margin-block-end is 10px", correct.imgMarginBlockEnd, "10px")) failures++;
  if (!check("correct: CSS editor holds the float rule", correct.cssText.includes("float: inline-start"), true)) failures++;
  await page.screenshot({ path: path.join(workDir, "correct.png") });

  // Deliberate break, in a temporary runtime fixture only: remove
  // the float from the image through the page's own CSS editor.
  await page.fill(".playable-css", ".box {\n  inline-size: 200px;\n  writing-mode: horizontal-tb;\n}\n\nimg {\n  float: none;\n  margin-inline-end: 10px;\n  margin-block-end: 10px;\n}");
  await page.waitForTimeout(500);
  const broken = await stateOf();
  if (!check("broken fixture: image float is none (regression visible)", broken.imgFloat, "none")) failures++;
  if (!check("broken fixture: float differs from the correct state", broken.imgFloat !== correct.imgFloat, true)) failures++;
  await page.screenshot({ path: path.join(workDir, "broken.png") });

  // Reset restores the correct state — no mutation remains.
  await page.click("#reset");
  await page.waitForTimeout(500);
  const restored = await stateOf();
  if (!check("after Reset: image floats inline-start again", restored.imgFloat, "inline-start")) failures++;
  if (!check("after Reset: box writing-mode is horizontal-tb again", restored.boxWritingMode, "horizontal-tb")) failures++;
  if (!check("after Reset: box inline-size is 200px again", restored.boxInlineSize, "200px")) failures++;
  if (!check("after Reset: CSS editor is back to the original text", restored.cssText, correct.cssText)) failures++;
  if (!check("after Reset: HTML editor is back to the original text", restored.htmlText, correct.htmlText)) failures++;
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
  task: "R56-T049",
  page: pagePath,
  command: "node tests/course/r56-t049.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "Preview box 200px inline-size, horizontal-tb; star image floats inline-start with 10px inline-end and block-end margins. Break was made only at runtime via the page editor (float: none) and undone with Reset. No source change.",
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R56-T049 evidence\n\nPage: \`learn/writing-modes/float.html\`\nRun: \`node tests/course/r56-t049.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nMain behaviour: the preview box is 200px inline-size in\nhorizontal-tb writing mode; the star image floats inline-start\nwith 10px margins on the inline-end and block-end.\n\nDeliberate break: the editable CSS was changed at runtime so\nthe image floated none — the test detected float: none, which\ndiffers from the correct inline-start. Reset restored the\noriginal CSS and HTML, so the final application has no mutation.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the correct / broken / after-reset screenshots.\n`
);
console.log(report.passed ? "R56-T049: PASS" : "R56-T049: FAIL");
process.exit(report.passed ? 0 : 1);
