import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const workDir = path.join(repoRoot, "work", "R56-T038");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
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
  const xssPayload = '<img src=x onerror="window.__xssFired = true">';

  const results = {
    task: "R56-T038",
    page: "multicol/styling/column-gap.html",
    companionPage: "multicol/styling/column-gap-text-preview.html",
    toolVersions: {
      node: process.version,
      chromium: browser.version(),
    },
    baseline: "column-gap.html is an HTML/CSS live playground using innerHTML for #code with no plain-text input; added isolated companion column-gap-text-preview.html using textContent.",
    checks: {},
  };

  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Verify existing column-gap.html anchors and computed layout
    await page.goto(`${baseUrl}/multicol/styling/column-gap.html`, { waitUntil: "networkidle" });
    await page.waitForSelector("#code");
    await page.waitForSelector("#reset");
    const multicolStyle = await page.$eval("section .container", (el) => {
      const cs = getComputedStyle(el);
      return { columnCount: cs.columnCount, columnGap: cs.columnGap };
    });
    assert.equal(multicolStyle.columnCount, "3", "Expected column-count: 3");
    assert.equal(multicolStyle.columnGap, "40px", "Expected column-gap: 40px");
    await page.screenshot({ path: path.join(workDir, "column-gap.png"), fullPage: true });

    // 2. Verify isolated companion keeps fixture text as literal text
    await page.goto(`${baseUrl}/multicol/styling/column-gap-text-preview.html`, { waitUntil: "networkidle" });
    await page.waitForSelector("#text-input");
    await page.waitForSelector("#text-preview");
    await page.fill("#text-input", xssPayload);

    const safeCheck = await page.evaluate(() => ({
      textContent: document.getElementById("text-preview").textContent,
      imgCount: document.querySelectorAll("#text-preview img").length,
      xssFired: window.__xssFired === true,
    }));

    assert.equal(safeCheck.textContent, xssPayload, "Expected payload to render literally as text");
    assert.equal(safeCheck.imgCount, 0, "Expected zero injected <img> elements");
    assert.equal(safeCheck.xssFired, false, "Expected onerror handler not to execute");
    await page.screenshot({ path: path.join(workDir, "safe-text-preview.png"), fullPage: true });

    await page.click("#reset");
    const resetText = await page.textContent("#text-preview");
    assert.match(resetText, /Veggies es bonus vobis/, "Expected #reset to restore default text");

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    results.checks = { multicolStyle, safeCheck, resetRestored: true, passed: true };
    fs.writeFileSync(path.join(workDir, "evidence.json"), JSON.stringify(results, null, 2));
    console.log("R56-T038 PASS");
    await context.close();
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T038 FAIL:", err);
  process.exit(1);
});
