import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const workDir = path.join(repoRoot, "work", "R56-T039");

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

async function testViewport(browser, baseUrl, viewport, label) {
  const context = await browser.newContext({
    viewport,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto(`${baseUrl}/flexbox/order/order.html`, { waitUntil: "networkidle" });
  await page.waitForSelector("#code");
  await page.waitForSelector("#reset");

  const layout = await page.evaluate(() => {
    const box = document.querySelector("section .box");
    const items = [...box.children].map((el) => ({
      text: el.textContent.trim(),
      left: el.getBoundingClientRect().left,
      order: getComputedStyle(el).order,
    }));
    items.sort((a, b) => a.left - b.left);
    return {
      reducedMotionMatches: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      animationCount: document.getAnimations().length,
      display: getComputedStyle(box).display,
      flexDirection: getComputedStyle(box).flexDirection,
      visualOrder: items.map((i) => i.text),
    };
  });

  assert.equal(layout.reducedMotionMatches, true, `${label}: expected prefers-reduced-motion: reduce`);
  assert.equal(layout.animationCount, 0, `${label}: expected no animations on static demo`);
  assert.equal(layout.display, "flex", `${label}: expected .box display flex`);
  assert.equal(layout.flexDirection, "row", `${label}: expected .box flex-direction row`);
  assert.deepEqual(layout.visualOrder, ["3", "5", "1", "2", "4"], `${label}: unexpected visual flex order`);

  // Tab through all 5 links — verify yellow :focus indicator on each
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    const fc = await page.evaluate(() => {
      const active = document.activeElement;
      const cs = getComputedStyle(active);
      return {
        tag: active.tagName,
        backgroundColor: cs.backgroundColor,
        visibleSize: active.getBoundingClientRect().width > 0 && active.getBoundingClientRect().height > 0,
      };
    });
    assert.equal(fc.tag, "A", `${label}: link ${i + 1} should be focused after ${i + 1} Tab(s)`);
    assert.equal(fc.backgroundColor, "rgb(255, 255, 0)", `${label}: link ${i + 1} should have yellow focus background`);
    assert.equal(fc.visibleSize, true, `${label}: link ${i + 1} must have non-zero size`);
  }

  // Continue tabbing to reach #code (first textarea) — verify it is reachable and visible
  await page.keyboard.press("Tab");
  const codeTextareaFocus = await page.evaluate(() => ({
    tag: document.activeElement.tagName,
    id: document.activeElement.id,
    hasSize: document.activeElement.getBoundingClientRect().width > 0,
  }));
  assert.ok(
    codeTextareaFocus.tag === "TEXTAREA" || codeTextareaFocus.tag === "INPUT",
    `${label}: expected Tab after links to reach a textarea/input (got ${codeTextareaFocus.tag}#${codeTextareaFocus.id})`,
  );
  assert.equal(codeTextareaFocus.hasSize, true, `${label}: #code textarea/input must have non-zero width`);

  await page.screenshot({ path: path.join(workDir, `${label}.png`), fullPage: true });
  await page.click("#reset");
  assert.equal(pageErrors.length, 0, `${label}: unexpected page errors: ${pageErrors.join("; ")}`);

  await context.close();
  return { layout, linkFocusTested: 5, codeTextareaFocus };
}

async function run() {
  fs.mkdirSync(workDir, { recursive: true });
  const { server, baseUrl } = await startServer(repoRoot);
  const browser = await chromium.launch();

  try {
    const desktop = await testViewport(browser, baseUrl, { width: 1280, height: 800 }, "desktop-1280");
    const mobile = await testViewport(browser, baseUrl, { width: 375, height: 812 }, "mobile-375");

    const results = {
      task: "R56-T039",
      page: "flexbox/order/order.html",
      toolVersions: {
        node: process.version,
        chromium: browser.version(),
      },
      inputs: {
        anchors: ["#code", "#reset"],
        viewports: ["1280x800 (desktop)", "375x812 (mobile)"],
        reducedMotion: "emulated via Playwright context reducedMotion:'reduce'",
      },
      baseline: {
        observed: "order.html is a non-animated static flexbox order demo with yellow :focus styling on .box > * a. The .box has width:500px so it overflows at 375px—this is intentional upstream behaviour; no motion is present.",
      },
      checks: { desktop, mobile, passed: true },
    };
    fs.writeFileSync(path.join(workDir, "evidence.json"), JSON.stringify(results, null, 2));
    console.log("R56-T039 PASS");
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T039 FAIL:", err);
  process.exit(1);
});
