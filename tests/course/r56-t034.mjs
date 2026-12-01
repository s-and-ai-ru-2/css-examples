import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_DIR = path.join(REPO_ROOT, "work", "R56-T034");
const TARGET_PATH = "/learn/cascade/all.html";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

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
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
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
  const results = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`http://127.0.0.1:${port}${TARGET_PATH}`, { waitUntil: "networkidle" });

    // Round 1: modify HTML & CSS, then reset
    await page.locator(".playable-html").fill("<blockquote><p>Edited</p></blockquote>");
    await page.locator(".playable-html").dispatchEvent("input");
    await page.locator("#reset").click();

    const afterFirstReset = await page.evaluate(() => ({
      blockquoteCount: document.querySelectorAll(".preview blockquote").length,
      resetButtonCount: document.querySelectorAll("#reset").length,
      firstBg: getComputedStyle(document.querySelector(".preview blockquote:first-child")).backgroundColor,
      secondBg: getComputedStyle(document.querySelector(".preview blockquote.fix-this")).backgroundColor,
    }));
    assert.equal(afterFirstReset.blockquoteCount, 2);
    assert.equal(afterFirstReset.resetButtonCount, 1);
    assert.equal(afterFirstReset.firstBg, "rgb(255, 165, 0)");
    assert.equal(afterFirstReset.secondBg, "rgba(0, 0, 0, 0)");
    results.push({ check: "first_reset_cycle", expected: "2 blockquotes, 1 reset, orange vs unset", actual: afterFirstReset, passed: true });

    // Round 2: modify again, then reset a second time
    await page.locator(".playable-html").fill("<blockquote><p>Second edit</p></blockquote>");
    await page.locator(".playable-html").dispatchEvent("input");
    await page.locator("#reset").click();

    const afterSecondReset = await page.evaluate(() => ({
      blockquoteCount: document.querySelectorAll(".preview blockquote").length,
      resetButtonCount: document.querySelectorAll("#reset").length,
      firstBg: getComputedStyle(document.querySelector(".preview blockquote:first-child")).backgroundColor,
      secondBg: getComputedStyle(document.querySelector(".preview blockquote.fix-this")).backgroundColor,
    }));
    assert.deepEqual(afterSecondReset, afterFirstReset, "Second reset must produce identical DOM and styles with no duplicates");
    results.push({ check: "second_reset_cycle_idempotent", expected: "identical to first reset", actual: afterSecondReset, passed: true });

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

    fs.mkdirSync(WORK_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(WORK_DIR, "results.json"),
      JSON.stringify({ taskId: "R56-T034", page: TARGET_PATH, toolVersions: { node: process.version, chromium: browser.version() }, results }, null, 2) + "\n"
    );
    fs.writeFileSync(
      path.join(WORK_DIR, "report.md"),
      `# R56-T034 Verification Report\n\n- **Page:** \`${TARGET_PATH}\`\n- **Node:** \`${process.version}\`\n- **Chromium:** \`${browser.version()}\`\n- **Checks passed:** ${results.length}/${results.length}\n`
    );
    console.log(`PASS: ${results.length}/${results.length} checks passed for R56-T034.`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
