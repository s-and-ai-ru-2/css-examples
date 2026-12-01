import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const screenshotDir = path.join(repoRoot, "work/R56-T022/screenshots");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
};

function startServer() {
  const requests = [];
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(repoRoot, safePath === "/" ? "index.html" : safePath);

    if (!filePath.startsWith(repoRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      requests.push({ path: reqPath, status: 404 });
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    requests.push({ path: reqPath, status: 200 });
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, requests, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function checkViewport(browser, baseUrl, requests, viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];
  const requestStartIndex = requests.length;

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
      httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  try {
    await page.goto(`${baseUrl}/houdini/css_painting_api/example-boxbg.html`, { waitUntil: "networkidle" });
    await page.waitForTimeout(150);

    const layout = await page.evaluate(() => {
      const docEl = document.documentElement;
      const body = document.body;
      const ul = document.querySelector("ul");
      const items = [...document.querySelectorAll("ul > li")];

      const itemMetrics = items.map((li, index) => {
        const rect = li.getBoundingClientRect();
        const cs = getComputedStyle(li);
        return {
          index,
          text: li.textContent.trim(),
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          scrollWidth: li.scrollWidth,
          clientWidth: li.clientWidth,
          backgroundImage: cs.backgroundImage,
          boxColor: cs.getPropertyValue("--boxColor").trim(),
          widthSubtractor: cs.getPropertyValue("--widthSubtractor").trim(),
        };
      });

      const overflowingElements = [...document.querySelectorAll("body, body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.right > window.innerWidth + 1 || r.left < -1;
        })
        .map((el) => el.tagName);

      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        docScrollWidth: docEl.scrollWidth,
        docClientWidth: docEl.clientWidth,
        bodyScrollWidth: body.scrollWidth,
        hasPaintWorklet: typeof CSS !== "undefined" && "paintWorklet" in CSS,
        ulRect: ul ? ul.getBoundingClientRect().toJSON() : null,
        items: itemMetrics,
        overflowingElements,
      };
    });

    const viewportRequests = requests.slice(requestStartIndex);
    const workletLoaded = viewportRequests.some(
      (r) => r.path === "/houdini/css_painting_api/boxbg.js" && r.status === 200,
    );
    assert.equal(workletLoaded, true, `${viewport.name}: boxbg.js paint worklet must load with HTTP 200`);
    assert.equal(layout.hasPaintWorklet, true, `${viewport.name}: CSS.paintWorklet must be supported`);
    assert.ok(layout.docScrollWidth <= layout.innerWidth, `${viewport.name}: unexpected horizontal overflow (docScrollWidth=${layout.docScrollWidth} > innerWidth=${layout.innerWidth})`);
    assert.ok(layout.bodyScrollWidth <= layout.innerWidth, `${viewport.name}: body overflow (bodyScrollWidth=${layout.bodyScrollWidth} > innerWidth=${layout.innerWidth})`);
    assert.deepEqual(layout.overflowingElements, [], `${viewport.name}: overflowing elements found`);

    assert.equal(layout.items.length, 18, `${viewport.name}: expected 18 list items`);
    for (let i = 0; i < layout.items.length; i += 1) {
      const item = layout.items[i];
      assert.ok(item.width > 0 && item.height > 0, `${viewport.name}: item ${i} must have non-zero size`);
      assert.ok(item.scrollWidth <= item.clientWidth + 1, `${viewport.name}: item ${i} text is clipped horizontally`);
      assert.ok(item.backgroundImage.includes("paint(boxbg)"), `${viewport.name}: item ${i} must use paint(boxbg)`);
      assert.ok(item.boxColor.length > 0, `${viewport.name}: item ${i} must resolve --boxColor`);
      if (i > 0) {
        assert.ok(item.top >= layout.items[i - 1].bottom - 1, `${viewport.name}: item ${i} must follow previous item vertically`);
      }
    }

    await page.screenshot({ path: path.join(screenshotDir, viewport.screenshot), fullPage: true });

    assert.deepEqual(pageErrors, [], `${viewport.name} page errors: ${pageErrors.join("; ")}`);
    assert.deepEqual(consoleErrors, [], `${viewport.name} console errors: ${consoleErrors.join("; ")}`);
    assert.deepEqual(httpErrors, [], `${viewport.name} HTTP errors: ${httpErrors.join("; ")}`);

    return layout;
  } finally {
    await context.close();
  }
}

async function run() {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const { server, requests, baseUrl } = await startServer();
  const browser = await chromium.launch();

  try {
    const mobile = await checkViewport(browser, baseUrl, requests, {
      name: "mobile",
      width: 360,
      height: 800,
      screenshot: "mobile-360x800.png",
    });
    const desktop = await checkViewport(browser, baseUrl, requests, {
      name: "desktop",
      width: 1280,
      height: 800,
      screenshot: "desktop-1280x800.png",
    });

    const mobileTexts = mobile.items.map((item) => item.text);
    const desktopTexts = desktop.items.map((item) => item.text);
    assert.deepEqual(mobileTexts, desktopTexts, "Rendered content order must match between mobile and desktop");

    console.log("R56-T022 PASSED:", {
      mobile: {
        viewport: "360x800",
        docScrollWidth: mobile.docScrollWidth,
        ulWidth: mobile.ulRect.width,
        itemCount: mobile.items.length,
        overflowingElements: mobile.overflowingElements.length,
      },
      desktop: {
        viewport: "1280x800",
        docScrollWidth: desktop.docScrollWidth,
        ulWidth: desktop.ulRect.width,
        itemCount: desktop.items.length,
        overflowingElements: desktop.overflowingElements.length,
      },
      contentOrderPreserved: true,
    });
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T022 FAILED:", err);
  process.exitCode = 1;
});
