import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_DIR = path.join(REPO_ROOT, "work", "R56-T033");
const TARGET_PATH = "/box-alignment/overview/grid-gap.html";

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
  const results = [];

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`http://127.0.0.1:${port}${TARGET_PATH}`, { waitUntil: "networkidle" });

    // 1. Baseline: 6 grid items inside section .box
    const baselineCount = await page.locator("section .box > div").count();
    assert.equal(baselineCount, 6, "Baseline must render 6 grid items");
    results.push({ check: "baseline_grid", expected: 6, actual: baselineCount, passed: true });

    // 2. Empty result fixture: clear #code
    await page.locator("#code").fill("");
    await page.locator("#code").dispatchEvent("input");
    const emptyCount = await page.locator("section .box > div").count();
    assert.equal(emptyCount, 0, "Empty #code must render 0 grid items without crashing");
    results.push({ check: "empty_code_fixture", expected: 0, actual: emptyCount, passed: true });

    // 3. Missing image asset fixture with readable fallback
    await page.locator("#code").fill('<div class="box"><img id="missing-img" src="/missing-asset.png" alt="Grid item fallback" /></div>');
    await page.locator("#code").dispatchEvent("input");
    await page.waitForTimeout(200);
    const imgState = await page.evaluate(() => {
      const img = document.querySelector("#missing-img");
      return { exists: Boolean(img), naturalWidth: img?.naturalWidth ?? -1, alt: img?.getAttribute("alt") };
    });
    assert.equal(imgState.exists, true);
    assert.equal(imgState.naturalWidth, 0, "Missing image must fail to load (naturalWidth=0)");
    assert.equal(imgState.alt, "Grid item fallback", "Readable alt fallback must be preserved");
    results.push({ check: "missing_asset_fallback", expected: "naturalWidth=0 with readable alt", actual: imgState, passed: true });

    // 4. Reset restores original 6-item grid
    await page.locator("#reset").click();
    const restoredCount = await page.locator("section .box > div").count();
    assert.equal(restoredCount, 6, "#reset must restore 6 grid items");
    results.push({ check: "reset_restores_grid", expected: 6, actual: restoredCount, passed: true });

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

    fs.mkdirSync(WORK_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(WORK_DIR, "results.json"),
      JSON.stringify({ taskId: "R56-T033", page: TARGET_PATH, toolVersions: { node: process.version, chromium: browser.version() }, results }, null, 2) + "\n"
    );
    fs.writeFileSync(
      path.join(WORK_DIR, "report.md"),
      `# R56-T033 Verification Report\n\n- **Page:** \`${TARGET_PATH}\`\n- **Node:** \`${process.version}\`\n- **Chromium:** \`${browser.version()}\`\n- **Checks passed:** ${results.length}/${results.length}\n`
    );
    console.log(`PASS: ${results.length}/${results.length} checks passed for R56-T033.`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
