import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_DIR = path.join(REPO_ROOT, "work", "R56-T035");
const TARGET_PATH = "/flexbox/ratios/flex-grow.html";

function startServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, relPath);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function main() {
  const { server, port } = await startServer(REPO_ROOT);
  let browser;
  const pageErrors = [];
  const externalRequests = [];
  const results = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith(`http://127.0.0.1:${port}/`)) {
        return route.continue();
      }
      externalRequests.push(url);
      return route.abort();
    });

    await page.goto(`http://127.0.0.1:${port}${TARGET_PATH}`, { waitUntil: "networkidle" });

    // 1. Deterministic equal flex-grow=1 widths
    const widths = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section .box > div")).map((el) => ({
        width: el.getBoundingClientRect().width,
        flexGrow: getComputedStyle(el).flexGrow,
      }))
    );
    assert.equal(widths.length, 3);
    assert.ok(widths.every((w) => w.flexGrow === "1"), "All items must have flexGrow=1");
    const maxDiff = Math.max(...widths.map((w) => w.width)) - Math.min(...widths.map((w) => w.width));
    assert.ok(maxDiff < 2, `Expected equal widths with flex: 1 1 0, got diff=${maxDiff}`);
    results.push({ check: "deterministic_equal_flex_grow", expected: "3 equal-width items (~166.7px)", actual: widths, passed: true });

    // 2. Edit CSS to give first child flex: 2 1 0 and verify ratio change
    await page.locator(".playable-css").fill(".box { display: flex; }\n.box > * { flex: 1 1 0; }\n.box > :first-child { flex: 2 1 0; }");
    await page.locator(".playable-css").dispatchEvent("input");
    const updatedWidths = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section .box > div")).map((el) => el.getBoundingClientRect().width)
    );
    assert.ok(updatedWidths[0] > updatedWidths[1] * 1.5, "First item with flex-grow: 2 must be wider than siblings");
    results.push({ check: "flex_grow_2_ratio", expected: "item[0] > 1.5 * item[1]", actual: updatedWidths, passed: true });

    // 3. Reset restores deterministic baseline
    await page.locator("#reset").click();
    const restoredWidths = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section .box > div")).map((el) => el.getBoundingClientRect().width)
    );
    const restoredDiff = Math.max(...restoredWidths) - Math.min(...restoredWidths);
    assert.ok(restoredDiff < 2, "Reset must restore equal item widths");
    results.push({ check: "reset_restores_deterministic_widths", expected: "diff < 2px", actual: restoredWidths, passed: true });

    assert.equal(externalRequests.length, 0, `Unexpected external requests: ${externalRequests.join(", ")}`);
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

    fs.mkdirSync(WORK_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(WORK_DIR, "results.json"),
      JSON.stringify({ taskId: "R56-T035", page: TARGET_PATH, toolVersions: { node: process.version, chromium: browser.version() }, results }, null, 2) + "\n"
    );
    fs.writeFileSync(
      path.join(WORK_DIR, "report.md"),
      `# R56-T035 Verification Report\n\n- **Page:** \`${TARGET_PATH}\`\n- **Node:** \`${process.version}\`\n- **Chromium:** \`${browser.version()}\`\n- **External requests:** \`0\`\n- **Checks passed:** ${results.length}/${results.length}\n`
    );
    console.log(`PASS: ${results.length}/${results.length} checks passed for R56-T035.`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
