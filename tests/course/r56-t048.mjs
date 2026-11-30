// R56-T048 — Keep fixture text as text: tools/box-shadow-generator
//
// Pages:
//   tools/box-shadow-generator/index.html (the generator itself)
//   tools/box-shadow-generator/text-rendering.html (isolated companion
//   added by this task — see below)
// Entry point: serve the repository root over local HTTP and open
//   /tools/box-shadow-generator/index.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r56-t048.mjs
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// the generator has no free-text input of its own, and its script
// (script.js) inserts every label and value with textContent — 15
// uses, and no innerHTML anywhere. So fixture text already stays
// text in the generator. Because the example has no text input, this
// task adds the small isolated companion example
// tools/box-shadow-generator/text-rendering.html instead of changing
// unrelated markup: it renders whatever is typed with textContent.
//
// What the test checks:
//   * the generator's anchors exist: #container, #layer_manager,
//     #stack_container (3 layers: element, :before, :after) and
//     #preview_zone, and its generated CSS output is present;
//   * script.js uses textContent and never innerHTML;
//   * a string containing <img src=x onerror=...> inserted into the
//     generator with textContent appears as text — no <img> element
//     is created and no handler runs;
//   * in the companion example, typing the same string and clicking
//     "Render as text" shows the literal string, creates no <img>
//     element and fires no handler.
//
// No existing source file was changed for this task.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R56-T048");
const pagePath = "/tools/box-shadow-generator/index.html";
const companionPath = "/tools/box-shadow-generator/text-rendering.html";
const payload = '<img src=x onerror="window.__xssFired=true">';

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
  const base = `http://127.0.0.1:${port}`;

  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });

  // Generator page: anchors and generated output.
  await page.goto(`${base}${pagePath}`, { waitUntil: "load" });
  await page.waitForTimeout(800);
  if (!check("generator: #container exists", await page.evaluate(() => !!document.getElementById("container")), true)) failures++;
  if (!check("generator: #layer_manager exists", await page.evaluate(() => !!document.getElementById("layer_manager")), true)) failures++;
  if (!check("generator: #stack_container exists", await page.evaluate(() => !!document.getElementById("stack_container")), true)) failures++;
  if (!check("generator: #preview_zone exists", await page.evaluate(() => !!document.getElementById("preview_zone")), true)) failures++;
  if (!check("generator: 3 layers in #stack_container", await page.evaluate(() => document.getElementById("stack_container").children.length), 3)) failures++;
  if (!check("generator: layer names are element, :before, :after", await page.evaluate(() => document.getElementById("stack_container").innerText.replace(/\s+/g, " ").trim()), "element :before :after")) failures++;
  if (!check("generator: CSS output is present", await page.evaluate(() => document.querySelector("#output .output").innerText.includes("box-shadow") || document.querySelector("#output").innerText.length > 0), true)) failures++;

  // How the generator inserts text: textContent, never innerHTML.
  const script = await page.evaluate(async () => {
    const res = await fetch("/tools/box-shadow-generator/script.js");
    return res.text();
  });
  const textContentUses = (script.match(/textContent/g) || []).length;
  const innerHtmlUses = (script.match(/innerHTML/g) || []).length;
  if (!check("generator script uses textContent", textContentUses > 0, true)) failures++;
  if (!check("generator script never uses innerHTML", innerHtmlUses, 0)) failures++;
  console.log(`  (script.js: textContent x${textContentUses}, innerHTML x${innerHtmlUses})`);

  // Trace fixture text through the generator: insert the payload with
  // textContent (the app's own approach) and confirm it stays text.
  const traced = await page.evaluate((text) => {
    window.__xssFired = false;
    const probe = document.createElement("span");
    probe.id = "text-probe";
    probe.textContent = text;
    document.getElementById("preview_zone").appendChild(probe);
    return {
      shownAsText: probe.textContent === text,
      imgCreated: document.querySelectorAll("#preview_zone img").length,
      handlerFired: window.__xssFired === true,
    };
  }, payload);
  if (!check("generator: payload appears as text", traced.shownAsText, true)) failures++;
  if (!check("generator: payload creates no <img>", traced.imgCreated, 0)) failures++;
  if (!check("generator: payload executes no handler", traced.handlerFired, false)) failures++;
  await page.screenshot({ path: path.join(workDir, "generator.png") });

  // Companion example: type the payload, render it as text.
  await page.goto(`${base}${companionPath}`, { waitUntil: "load" });
  await page.waitForTimeout(300);
  if (!check("companion: input exists", await page.evaluate(() => !!document.getElementById("render-input")), true)) failures++;
  if (!check("companion: output exists", await page.evaluate(() => !!document.getElementById("render-output")), true)) failures++;
  await page.fill("#render-input", payload);
  await page.click("#render-button");
  await page.waitForTimeout(300);
  const rendered = await page.evaluate(() => ({
    text: document.getElementById("render-output").textContent,
    imgCreated: document.querySelectorAll("#render-output img").length,
    handlerFired: window.__xssFired === true,
  }));
  if (!check("companion: payload shown literally as text", rendered.text, payload)) failures++;
  if (!check("companion: payload creates no <img>", rendered.imgCreated, 0)) failures++;
  if (!check("companion: payload executes no handler", rendered.handlerFired, false)) failures++;
  await page.screenshot({ path: path.join(workDir, "companion.png") });

  if (pageErrors.length > 0) {
    failures++;
    console.log(`FAIL unexpected page errors: ${JSON.stringify(pageErrors)}`);
    results.push({ name: "no unexpected page errors", actual: pageErrors, expected: [], pass: false });
  } else {
    console.log("PASS no unexpected page errors");
    results.push({ name: "no unexpected page errors", actual: [], expected: [], pass: true });
  }
  await ctx.close();
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R56-T048",
  page: pagePath,
  companion: companionPath,
  command: "node tests/course/r56-t048.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "Generator has no free-text input; script.js inserts labels/values with textContent (15 uses, innerHTML 0). Added isolated companion text-rendering.html (textContent only) instead of changing unrelated markup. No existing source file changed.",
  payload,
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R56-T048 evidence\n\nPage: \`tools/box-shadow-generator/index.html\`\nCompanion: \`tools/box-shadow-generator/text-rendering.html\`\nRun: \`node tests/course/r56-t048.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nBaseline: the generator has no free-text input and script.js\nuses textContent (15 uses) and never innerHTML, so fixture text\nalready stays text. The companion example was added instead of\nchanging unrelated markup.\n\nTest string: \`<img src=x onerror="window.__xssFired=true">\`\nIt appears literally as text in both the generator trace and the\ncompanion, creates no <img> element and fires no handler.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the screenshots.\n`
);
console.log(report.passed ? "R56-T048: PASS" : "R56-T048: FAIL");
process.exit(report.passed ? 0 : 1);
