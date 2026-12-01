import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const screenshotDir = path.join(repoRoot, "work/R56-T021/screenshots");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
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

async function inspectFocusState(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) {
      return { isBody: true };
    }
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      isBody: false,
      tag: el.tagName,
      id: el.id,
      className: el.className,
      ariaLabel: el.getAttribute("aria-label"),
      matchesFocusVisible: el.matches(":focus-visible"),
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineOffset: cs.outlineOffset,
      outlineColor: cs.outlineColor,
      width: rect.width,
      height: rect.height,
    };
  });
}

function assertVisibleFocus(focusInfo, label) {
  assert.equal(focusInfo.isBody, false, `${label}: focus must not fall back to document.body`);
  assert.equal(focusInfo.matchesFocusVisible, true, `${label}: element must match :focus-visible`);
  assert.notEqual(focusInfo.outlineStyle, "none", `${label}: outlineStyle must not be none`);
  assert.ok(parseFloat(focusInfo.outlineWidth) >= 2, `${label}: outlineWidth (${focusInfo.outlineWidth}) must be >= 2px`);
  assert.ok(focusInfo.width > 0 && focusInfo.height > 0, `${label}: focused element must be rendered`);
}

async function run() {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 } });
    const page = await context.newPage();

    const pageErrors = [];
    const consoleErrors = [];
    const httpErrors = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
        httpErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(`${baseUrl}/learn/values-units/calc.html`, { waitUntil: "networkidle" });

    // 1. Verify no positive tabindex exists anywhere in the document
    const positiveTabindexes = await page.evaluate(() => {
      return [...document.querySelectorAll("[tabindex]")]
        .map((el) => ({ tag: el.tagName, id: el.id, tabindex: Number(el.getAttribute("tabindex")) }))
        .filter((item) => Number.isFinite(item.tabindex) && item.tabindex > 0);
    });
    assert.equal(positiveTabindexes.length, 0, `Unexpected positive tabindex: ${JSON.stringify(positiveTabindexes)}`);

    // 2. Verify initial calc() layout: .wrapper = 400px, .box = calc(20% + 100px) = 180px
    const initialBox = await page.evaluate(() => ({
      wrapperWidth: document.querySelector(".wrapper")?.getBoundingClientRect().width,
      boxWidth: document.querySelector(".box")?.getBoundingClientRect().width,
      boxText: document.querySelector(".box")?.textContent?.trim(),
    }));
    assert.equal(initialBox.wrapperWidth, 400, "Initial .wrapper width must be 400px");
    assert.equal(initialBox.boxWidth, 180, "Initial .box calc(20% + 100px) width must be 180px");
    assert.equal(initialBox.boxText, "My width is calculated.");

    await page.screenshot({ path: path.join(screenshotDir, "01-initial.png"), fullPage: true });

    // 3. Tab to CSS textarea, inspect focus indicator, edit CSS via keyboard
    await page.keyboard.press("Tab");
    const cssFocus = await inspectFocusState(page);
    assert.equal(cssFocus.tag, "TEXTAREA");
    assert.ok(cssFocus.className.includes("playable-css"), "First Tab stop must be .playable-css");
    assert.equal(cssFocus.ariaLabel, "CSS code");
    assertVisibleFocus(cssFocus, "CSS textarea");

    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(".wrapper { width: 400px; }\n.box { width: calc(50% + 20px); }");
    const updatedWidth = await page.locator(".box").evaluate((el) => el.getBoundingClientRect().width);
    assert.equal(updatedWidth, 220, "Keyboard CSS edit calc(50% + 20px) of 400px must produce 220px");

    // 4. Tab to HTML textarea, inspect focus indicator, edit HTML via keyboard
    await page.keyboard.press("Tab");
    const htmlFocus = await inspectFocusState(page);
    assert.equal(htmlFocus.tag, "TEXTAREA");
    assert.ok(htmlFocus.className.includes("playable-html"), "Second Tab stop must be .playable-html");
    assert.equal(htmlFocus.ariaLabel, "HTML code");
    assertVisibleFocus(htmlFocus, "HTML textarea");

    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type('<div class="wrapper"><div class="box">Keyboard updated</div></div>');
    const updatedText = await page.locator(".box").textContent();
    assert.equal(updatedText?.trim(), "Keyboard updated", "Keyboard HTML edit must update .preview");

    // 5. Tab to #reset button, inspect visible focus, capture screenshot, activate with Enter
    await page.keyboard.press("Tab");
    const resetFocus = await inspectFocusState(page);
    assert.equal(resetFocus.tag, "INPUT");
    assert.equal(resetFocus.id, "reset", "Third Tab stop must be #reset");
    assertVisibleFocus(resetFocus, "#reset button");

    await page.screenshot({ path: path.join(screenshotDir, "02-edited-reset-focused.png"), fullPage: true });

    await page.keyboard.press("Enter");
    const afterEnterReset = await page.evaluate(() => ({
      boxWidth: document.querySelector(".box")?.getBoundingClientRect().width,
      boxText: document.querySelector(".box")?.textContent?.trim(),
      cssValue: document.querySelector(".playable-css")?.value,
      htmlValue: document.querySelector(".playable-html")?.value,
    }));
    assert.equal(afterEnterReset.boxWidth, 180, "Enter on #reset must restore .box width to 180px");
    assert.equal(afterEnterReset.boxText, "My width is calculated.", "Enter on #reset must restore .box text");
    assert.ok(afterEnterReset.cssValue.includes("calc(20% + 100px)"), "Enter on #reset must restore CSS textarea");
    assert.ok(afterEnterReset.htmlValue.includes("My width is calculated."), "Enter on #reset must restore HTML textarea");

    await page.screenshot({ path: path.join(screenshotDir, "03-after-reset.png"), fullPage: true });

    // 6. Test Shift+Tab reverse traversal and Space activation on #reset
    await page.keyboard.press("Shift+Tab");
    const backToHtml = await inspectFocusState(page);
    assert.ok(backToHtml.className.includes("playable-html"), "Shift+Tab from #reset must return to .playable-html");

    await page.keyboard.press("Shift+Tab");
    const backToCss = await inspectFocusState(page);
    assert.ok(backToCss.className.includes("playable-css"), "Shift+Tab from .playable-html must return to .playable-css");

    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(".wrapper { width: 300px; }\n.box { width: calc(50% + 10px); }");
    assert.equal(await page.locator(".box").evaluate((el) => el.getBoundingClientRect().width), 160);

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const resetAgain = await inspectFocusState(page);
    assert.equal(resetAgain.id, "reset");
    await page.keyboard.press("Space");
    assert.equal(await page.locator(".box").evaluate((el) => el.getBoundingClientRect().width), 180, "Space on #reset must restore .box width to 180px");

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join("; ")}`);
    assert.deepEqual(httpErrors, [], `Unexpected HTTP errors: ${httpErrors.join("; ")}`);

    console.log("R56-T021 PASSED:", {
      initialWidth: initialBox.boxWidth,
      editedWidth: updatedWidth,
      resetEnterWidth: afterEnterReset.boxWidth,
      positiveTabindexes: positiveTabindexes.length,
      focusIndicators: {
        css: { outline: `${cssFocus.outlineWidth} ${cssFocus.outlineStyle}`, color: cssFocus.outlineColor },
        html: { outline: `${htmlFocus.outlineWidth} ${htmlFocus.outlineStyle}`, color: htmlFocus.outlineColor },
        reset: { outline: `${resetFocus.outlineWidth} ${resetFocus.outlineStyle}`, color: resetFocus.outlineColor },
      },
    });
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T021 FAILED:", err);
  process.exitCode = 1;
});
