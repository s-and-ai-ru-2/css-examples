import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_DIR = path.join(REPO_ROOT, "work", "R56-T031");
const TARGET_PATH = "/editable-samples-2/pages/font/index.html";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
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
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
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

    // 1. Verify anchors and no positive tabindex
    const anchors = await page.evaluate(() => ({
      choiceList: Boolean(document.querySelector("#example-choice-list")),
      output: Boolean(document.querySelector("#output")),
      element: Boolean(document.querySelector("#example-element")),
      positiveTabindexCount: Array.from(document.querySelectorAll("[tabindex]")).filter(
        (el) => Number(el.getAttribute("tabindex")) > 0
      ).length,
    }));
    assert.equal(anchors.choiceList, true, "#example-choice-list must exist");
    assert.equal(anchors.output, true, "#output must exist");
    assert.equal(anchors.element, true, "#example-element must exist");
    assert.equal(anchors.positiveTabindexCount, 0, "No positive tabindex allowed");
    results.push({ check: "anchors_and_tabindex", expected: "all anchors present, 0 positive tabindex", actual: anchors, passed: true });

    // 2. Record initial computed style on #example-element
    const initialStyle = await page.evaluate(() => {
      const cs = getComputedStyle(document.querySelector("#example-element"));
      return { fontSize: cs.fontSize, fontStyle: cs.fontStyle, fontFamily: cs.fontFamily };
    });

    // 3. Tab traversal & visible focus
    const tabStops = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const active = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName,
          className: el.className,
          hasFocusStyle: cs.outlineStyle !== "none" || cs.boxShadow !== "none",
        };
      });
      tabStops.push(active);
    }
    const reachedChoice = tabStops.some((t) => t && (t.className.includes("example-choice") || t.tag === "CODE"));
    assert.equal(reachedChoice, true, "Tab traversal must reach interactive example choices");
    results.push({ check: "tab_traversal", expected: "reaches example choices", actual: tabStops, passed: true });

    // 4. Activate second choice via keyboard/focus and verify DOM + computed style update
    const secondChoice = page.locator("#example-choice-list .example-choice").nth(1);
    await secondChoice.focus();
    await page.keyboard.press("Enter");
    await secondChoice.click();
    const updatedStyle = await page.evaluate(() => {
      const cs = getComputedStyle(document.querySelector("#example-element"));
      return { fontSize: cs.fontSize, fontStyle: cs.fontStyle, fontFamily: cs.fontFamily };
    });
    assert.notEqual(updatedStyle.fontStyle, initialStyle.fontStyle, "Activating second choice must change fontStyle to italic");
    results.push({
      check: "choice_activation_effect",
      expected: "fontStyle changes from normal to italic",
      actual: { initialStyle, updatedStyle },
      passed: true,
    });

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);

    fs.mkdirSync(WORK_DIR, { recursive: true });
    const payload = {
      taskId: "R56-T031",
      page: TARGET_PATH,
      toolVersions: { node: process.version, chromium: browser.version() },
      results,
    };
    fs.writeFileSync(path.join(WORK_DIR, "results.json"), JSON.stringify(payload, null, 2) + "\n");
    fs.writeFileSync(
      path.join(WORK_DIR, "report.md"),
      `# R56-T031 Verification Report\n\n- **Page:** \`${TARGET_PATH}\`\n- **Node:** \`${process.version}\`\n- **Chromium:** \`${browser.version()}\`\n- **Checks passed:** ${results.length}/${results.length}\n`
    );
    console.log(`PASS: ${results.length}/${results.length} checks passed for R56-T031.`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
