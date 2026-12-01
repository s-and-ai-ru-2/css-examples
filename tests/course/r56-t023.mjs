import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const screenshotDir = path.join(repoRoot, "work/R56-T023/screenshots");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(repoRoot, safePath === "/" ? "index.html" : safePath);

    if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function readMainState(page) {
  return page.evaluate(() => {
    const bodyCs = getComputedStyle(document.body);
    const main = document.querySelector("main");
    const paragraphs = [...document.querySelectorAll("main p")].map((p) => {
      const r = p.getBoundingClientRect();
      return { textLength: p.textContent.trim().length, width: r.width, height: r.height };
    });
    const fonts = [...document.fonts].map((f) => ({ family: f.family, status: f.status }));
    return {
      color: bodyCs.color,
      backgroundColor: bodyCs.backgroundColor,
      fontFamily: bodyCs.fontFamily,
      hasMain: Boolean(main),
      paragraphs,
      fonts,
    };
  });
}

async function run() {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch();
  const validFontBytes = fs.readFileSync(path.join(repoRoot, "variable-fonts/fonts/Roboto-VF.woff2"));

  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await context.newPage();

    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Non-matching media-query fallback state (portrait, width < 600px)
    await page.goto(`${baseUrl}/learn/media-queries/or.html`, { waitUntil: "networkidle" });
    const fallbackState = await readMainState(page);
    assert.equal(fallbackState.hasMain, true, "Page must render <main> landmark");
    assert.equal(fallbackState.color, "rgb(34, 34, 34)", "Portrait < 600px must use explicit fallback color #222");
    assert.equal(fallbackState.backgroundColor, "rgb(255, 255, 255)", "Background must be explicit #fff");
    assert.ok(fallbackState.fontFamily.includes("sans-serif"), "Fallback font stack must be active");
    assert.equal(fallbackState.paragraphs.length, 2);
    for (const p of fallbackState.paragraphs) {
      assert.ok(p.textLength > 50 && p.width > 0 && p.height > 0, "Paragraphs must remain readable and visible");
    }
    await page.screenshot({ path: path.join(screenshotDir, "01-media-fallback-360x800.png"), fullPage: true });

    // 2. Media-query match recovery via min-width: 600px and orientation: landscape
    await page.setViewportSize({ width: 700, height: 800 });
    const wideState = await readMainState(page);
    assert.equal(wideState.color, "rgb(0, 0, 255)", "min-width: 600px must apply blue text");

    await page.setViewportSize({ width: 500, height: 300 });
    const landscapeState = await readMainState(page);
    assert.equal(landscapeState.color, "rgb(0, 0, 255)", "orientation: landscape must apply blue text");
    await page.screenshot({ path: path.join(screenshotDir, "02-media-matched-landscape.png"), fullPage: true });

    // 3. Missing font asset fixture (HTTP 404) with readable fallback
    await page.setViewportSize({ width: 360, height: 800 });
    let serveMissingFont = true;
    await page.route("**/__fixture__/course-font.woff2", async (route) => {
      if (serveMissingFont) {
        await route.fulfill({ status: 404, contentType: "text/plain", body: "Font not found" });
      } else {
        await route.fulfill({ status: 200, contentType: "font/woff2", body: validFontBytes });
      }
    });

    const injectFixtureFont = async () => {
      await page.addStyleTag({
        content: `
          @font-face {
            font-family: "CourseDemoFont";
            src: url("/__fixture__/course-font.woff2") format("woff2");
            font-display: swap;
          }
          body {
            font-family: "CourseDemoFont", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          }
        `,
      });
      await page.evaluate(async () => {
        try {
          await document.fonts.load('1em "CourseDemoFont"');
        } catch {
          // Expected when font fixture returns 404
        }
        await document.fonts.ready;
      });
    };

    await page.goto(`${baseUrl}/learn/media-queries/or.html`, { waitUntil: "networkidle" });
    await injectFixtureFont();

    const failedFontState = await readMainState(page);
    const failedFace = failedFontState.fonts.find((f) => f.family.replace(/"/g, "") === "CourseDemoFont");
    assert.ok(failedFace && failedFace.status !== "loaded", "Missing font fixture must not report loaded");
    assert.equal(failedFontState.color, "rgb(34, 34, 34)", "Readable fallback color must hold during failed font load");
    for (const p of failedFontState.paragraphs) {
      assert.ok(p.width > 0 && p.height > 0, "Text must render visibly via fallback font when webfont fails");
    }
    await page.screenshot({ path: path.join(screenshotDir, "03-failed-font-fallback.png"), fullPage: true });

    // 4. Recovery after restoring the font asset fixture
    serveMissingFont = false;
    const runtimeConsoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") runtimeConsoleErrors.push(msg.text());
    });

    await page.goto(`${baseUrl}/learn/media-queries/or.html`, { waitUntil: "networkidle" });
    await injectFixtureFont();

    const recoveredState = await readMainState(page);
    const loadedFace = recoveredState.fonts.find((f) => f.family.replace(/"/g, "") === "CourseDemoFont");
    assert.ok(loadedFace && loadedFace.status === "loaded", `Restored font fixture must load (got ${loadedFace?.status})`);
    assert.deepEqual(runtimeConsoleErrors, [], `Unexpected console errors after recovery: ${runtimeConsoleErrors.join("; ")}`);
    await page.screenshot({ path: path.join(screenshotDir, "04-restored-font-recovered.png"), fullPage: true });

    assert.deepEqual(pageErrors, [], `Unexpected uncaught page errors: ${pageErrors.join("; ")}`);

    console.log("R56-T023 PASSED:", {
      fallbackColor: fallbackState.color,
      wideMatchedColor: wideState.color,
      landscapeMatchedColor: landscapeState.color,
      failedFontStatus: failedFace.status,
      recoveredFontStatus: loadedFace.status,
      uncaughtPageErrors: pageErrors.length,
    });
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T023 FAILED:", err);
  process.exitCode = 1;
});
