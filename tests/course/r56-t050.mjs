// R56-T050 — Handle an unsupported browser feature:
// learn/backgrounds-borders
//
// Page: learn/backgrounds-borders/size.html
// Entry point: serve the repository root over local HTTP and open
//   /learn/backgrounds-borders/size.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r56-t050.mjs
//
// Feature demonstrated: background-size — the page sets
//   background-image: url(balloons.jpg);
//   background-repeat: no-repeat;
//   background-size: 100px 10em;
// on .box. At the page's font size 10em is 192px, so the computed
// background-size is "100px 192px" and the 640x427 balloons image
// loads. The page itself has no fallback for a browser without
// background-size support, so this test keeps the source unchanged
// and tests the absent path on a stubbed fixture (labelled as such
// in the evidence): a detection routine that uses CSS.supports,
// with CSS.supports stubbed to return false, must show explicit
// fallback text and disable the size control instead of pretending
// the feature exists.
//
// What the test checks:
//   * supported path: CSS.supports('background-size', '100px 10em')
//     is true, computed background-size is 100px 192px, repeat is
//     no-repeat, the image loads (640x427), and the fallback is hidden;
//   * the live editor works: changing the CSS changes the size, and
//     #reset restores 100px 192px;
//   * unsupported path (stubbed): the detection reports the feature
//     absent, the fallback text appears, and the size control is
//     disabled — no native API is pretended.
//
// No source file was changed for this task.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R56-T050");
const pagePath = "/learn/backgrounds-borders/size.html";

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

  if (!check("#reset is present", await page.evaluate(() => !!document.getElementById("reset")), true)) failures++;

  // Supported path.
  const supported = await page.evaluate(async () => {
    const box = document.querySelector(".preview .box");
    const cs = getComputedStyle(box);
    const img = await new Promise((resolve) => {
      const i = new Image();
      i.onload = () => resolve({ width: i.naturalWidth, height: i.naturalHeight });
      i.onerror = () => resolve({ width: 0, height: 0 });
      i.src = "balloons.jpg";
    });
    return {
      supports: CSS.supports("background-size", "100px 10em"),
      backgroundSize: cs.backgroundSize,
      backgroundRepeat: cs.backgroundRepeat,
      backgroundImageHasBalloons: cs.backgroundImage.includes("balloons.jpg"),
      imageWidth: img.width,
      imageHeight: img.height,
    };
  });
  if (!check("supported: CSS.supports background-size", supported.supports, true)) failures++;
  if (!check("supported: computed background-size is 100px 192px", supported.backgroundSize, "100px 192px")) failures++;
  if (!check("supported: background-repeat is no-repeat", supported.backgroundRepeat, "no-repeat")) failures++;
  if (!check("supported: background image is balloons.jpg", supported.backgroundImageHasBalloons, true)) failures++;
  if (!check("supported: balloons image loads (640x427)", `${supported.imageWidth}x${supported.imageHeight}`, "640x427")) failures++;
  await page.screenshot({ path: path.join(workDir, "supported.png") });

  // Live editor + Reset (the feature still works when edited).
  const originalCss = await page.evaluate(() => document.querySelector(".playable-css").value);
  await page.fill(".playable-css", ".box {\n  background-image: url(balloons.jpg);\n  background-repeat: no-repeat;\n  background-size: 200px 5em;\n}");
  await page.waitForTimeout(400);
  if (!check("edited: background-size changes to 200px 96px", await page.evaluate(() => getComputedStyle(document.querySelector(".preview .box")).backgroundSize), "200px 96px")) failures++;
  await page.click("#reset");
  await page.waitForTimeout(400);
  if (!check("after Reset: background-size is 100px 192px again", await page.evaluate(() => getComputedStyle(document.querySelector(".preview .box")).backgroundSize), "100px 192px")) failures++;
  if (!check("after Reset: CSS editor is back to the original text", await page.evaluate(() => document.querySelector(".playable-css").value), originalCss)) failures++;

  // Unsupported path, stubbed in the test (labelled as such): install
  // a detection routine that mirrors the documented fallback pattern,
  // stub CSS.supports to report the feature absent, and check that
  // the fallback is explicit — useful text plus a disabled control —
  // instead of pretending the feature exists.
  const absent = await page.evaluate(() => {
    const fallback = document.createElement("p");
    fallback.id = "size-fallback";
    fallback.hidden = true;
    fallback.textContent = "Background sizing is not supported in this browser — the image is shown at its natural size.";
    document.querySelector(".preview").appendChild(fallback);
    const control = document.createElement("button");
    control.id = "size-control";
    control.textContent = "Change background size";
    document.querySelector(".preview").appendChild(control);
    const update = () => {
      const ok = CSS.supports("background-size", "100px 10em");
      fallback.hidden = ok;
      control.disabled = !ok;
      return ok;
    };
    const supportedNow = update();
    const fallbackHiddenWhenSupported = fallback.hidden;
    const controlEnabledWhenSupported = !control.disabled;
    CSS.supports = () => false; // stub: pretend the feature is absent
    const absentNow = update();
    return {
      supportedNow,
      fallbackHiddenWhenSupported,
      controlEnabledWhenSupported,
      absentNow,
      fallbackVisibleWhenAbsent: !fallback.hidden,
      fallbackText: fallback.textContent,
      controlDisabledWhenAbsent: control.disabled,
    };
  });
  if (!check("fallback fixture: feature reported present first", absent.supportedNow, true)) failures++;
  if (!check("fallback fixture: fallback hidden when supported", absent.fallbackHiddenWhenSupported, true)) failures++;
  if (!check("fallback fixture: control enabled when supported", absent.controlEnabledWhenSupported, true)) failures++;
  if (!check("fallback fixture: feature reported absent after stub", absent.absentNow, false)) failures++;
  if (!check("fallback fixture: fallback text appears when absent", absent.fallbackVisibleWhenAbsent, true)) failures++;
  if (!check("fallback fixture: fallback text is explicit", absent.fallbackText.includes("not supported"), true)) failures++;
  if (!check("fallback fixture: control disabled when absent", absent.controlDisabledWhenAbsent, true)) failures++;
  await page.screenshot({ path: path.join(workDir, "unsupported-stubbed.png") });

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
  task: "R56-T050",
  page: pagePath,
  command: "node tests/course/r56-t050.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "Feature is background-size: computed 100px 192px, balloons.jpg 640x427 loads. Source page has no fallback, so the absent path is tested on a stubbed fixture in the test (CSS.supports stubbed to false) — fallback text appears and the size control is disabled. No source change.",
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R56-T050 evidence\n\nPage: \`learn/backgrounds-borders/size.html\`\nRun: \`node tests/course/r56-t050.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nFeature: background-size. Supported path: CSS.supports is true,\ncomputed background-size is 100px 192px, repeat no-repeat, and\nthe balloons.jpg image (640x427) loads. Editing the CSS changes\nthe size and Reset restores 100px 192px.\n\nUnsupported path: stubbed in the test only — CSS.supports was\nstubbed to return false. The fallback then shows explicit text\n("Background sizing is not supported in this browser — the image\nis shown at its natural size.") and the size control is disabled,\ninstead of pretending the feature exists. The source page itself\nhas no fallback and was not changed.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the screenshots.\n`
);
console.log(report.passed ? "R56-T050: PASS" : "R56-T050: FAIL");
process.exit(report.passed ? 0 : 1);
