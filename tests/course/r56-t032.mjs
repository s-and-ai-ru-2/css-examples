import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_DIR = path.join(REPO_ROOT, "work", "R56-T032");
const TARGET_PATH = "/learn/rwd/type-vw.html";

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

async function inspectViewport(page, url, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto(url, { waitUntil: "networkidle" });
  return page.evaluate(() => {
    const doc = document.documentElement;
    const h1 = document.querySelector("h1");
    const col1 = document.querySelector(".col1").getBoundingClientRect();
    const col2 = document.querySelector(".col2").getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      scrollWidth: doc.scrollWidth,
      overflowX: doc.scrollWidth > window.innerWidth,
      h1FontSizePx: parseFloat(getComputedStyle(h1).fontSize),
      col1Rect: { x: col1.x, y: col1.y, width: col1.width, height: col1.height },
      col2Rect: { x: col2.x, y: col2.y, width: col2.width, height: col2.height },
    };
  });
}

async function main() {
  const { server, port } = await startServer(REPO_ROOT);
  let browser;
  const pageErrors = [];
  const results = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const url = `http://127.0.0.1:${port}${TARGET_PATH}`;
    const mobile = await inspectViewport(page, url, 360, 800);
    assert.equal(mobile.overflowX, false, `Unexpected horizontal overflow at 360x800: ${mobile.scrollWidth} > ${mobile.innerWidth}`);
    assert.ok(mobile.col2Rect.y >= mobile.col1Rect.y + mobile.col1Rect.height - 1, "Columns must stack vertically at 360x800");
    results.push({ check: "viewport_360x800", expected: "no horizontal overflow, stacked columns", actual: mobile, passed: true });

    const desktop = await inspectViewport(page, url, 1280, 800);
    assert.equal(desktop.overflowX, false, `Unexpected horizontal overflow at 1280x800: ${desktop.scrollWidth} > ${desktop.innerWidth}`);
    assert.ok(desktop.col2Rect.x > desktop.col1Rect.x, "Columns must sit side-by-side at 1280x800");
    assert.ok(desktop.h1FontSizePx > mobile.h1FontSizePx, "h1 vw-based font-size must scale up on 1280px");
    results.push({ check: "viewport_1280x800", expected: "no horizontal overflow, 2-column grid, larger h1", actual: desktop, passed: true });

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

    fs.mkdirSync(WORK_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(WORK_DIR, "results.json"),
      JSON.stringify({ taskId: "R56-T032", page: TARGET_PATH, toolVersions: { node: process.version, chromium: browser.version() }, results }, null, 2) + "\n"
    );
    fs.writeFileSync(
      path.join(WORK_DIR, "report.md"),
      `# R56-T032 Verification Report\n\n- **Page:** \`${TARGET_PATH}\`\n- **Node:** \`${process.version}\`\n- **Chromium:** \`${browser.version()}\`\n- **360x800 h1:** \`${mobile.h1FontSizePx}px\`, overflow: \`${mobile.overflowX}\`\n- **1280x800 h1:** \`${desktop.h1FontSizePx}px\`, overflow: \`${desktop.overflowX}\`\n- **Checks passed:** ${results.length}/${results.length}\n`
    );
    console.log(`PASS: ${results.length}/${results.length} checks passed for R56-T032.`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
