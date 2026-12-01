#!/usr/bin/env node
/**
 * R56-T026 — Playwright browser check for display/multi-keyword/span-flex.html
 *
 * Verifies the teaching example end to end:
 *   - the page loads with no unexpected console errors or page errors;
 *   - the `#code` textarea holds the original HTML snippet and live-updates
 *     the rendered `<section>` on input;
 *   - the editable CSS textarea live-updates the computed styles
 *     (a `<span>` acting as a flex container);
 *   - the `#reset` button restores the original HTML, CSS and rendering.
 *
 * The check starts its own static HTTP server (node:http), runs in a fresh
 * Playwright browser context, writes evidence to work/R56-T026/post-check/
 * (override with EVIDENCE_DIR), and exits 1 on any failure.
 *
 * Usage: node tests/course/r56-t026.mjs
 */
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGE_PATH = "/display/multi-keyword/span-flex.html";
const EVIDENCE_DIR = process.env.EVIDENCE_DIR
  ? path.resolve(ROOT, process.env.EVIDENCE_DIR)
  : path.join(ROOT, "work", "R56-T026", "post-check");

const ORIGINAL_HTML = '<span class="flex">\n  Some text <em>emphasized text</em>\n</span>';
const ORIGINAL_CSS = ".flex {\n  border: 5px solid #ccc;\n  display: flex;\n  justify-content: space-between;\n}";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/** Serve the repository root over loopback on an ephemeral port. */
function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname === "/favicon.ico") {
        res.writeHead(204).end();
        return;
      }
      const filePath = path.join(ROOT, decodeURIComponent(url.pathname));
      if (!filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const data = await fs.readFile(filePath);
      res.writeHead(200, {
        "content-type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      });
      res.end(data);
    } catch (err) {
      res.writeHead(err.code === "ENOENT" || err.code === "EISDIR" ? 404 : 500).end(
        String(err.code || err),
      );
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function writeEvidence(page, checks, consoleMessages, pageErrors) {
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  try {
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "page.png"), fullPage: true });
  } catch (err) {
    console.warn(`evidence: screenshot skipped (${err.message})`);
  }
  const report = {
    capturedAt: new Date().toISOString(),
    page: PAGE_PATH,
    checks,
    consoleMessages,
    pageErrors,
  };
  await fs.writeFile(path.join(EVIDENCE_DIR, "checks.json"), `${JSON.stringify(report, null, 2)}\n`);
  const lines = consoleMessages.map((m) => `[${m.type}] ${m.text}`);
  if (lines.length === 0) lines.push("(no console messages)");
  for (const err of pageErrors) lines.push(`[pageerror] ${err}`);
  if (pageErrors.length === 0) lines.push("(no page errors)");
  await fs.writeFile(path.join(EVIDENCE_DIR, "console.log"), lines.join("\n") + "\n");
  console.log(`evidence written to ${path.relative(ROOT, EVIDENCE_DIR)}/`);
}

async function run() {
  const server = await startServer();
  const port = server.address().port;
  const pageUrl = `http://127.0.0.1:${port}${PAGE_PATH}`;
  console.log(`static server ready: ${pageUrl}`);

  const consoleMessages = [];
  const pageErrors = [];
  const checks = {};
  let browser;

  try {
    browser = await chromium.launch();
    const context = await browser.newContext(); // fresh context per run
    const page = await context.newPage();
    page.on("console", (msg) => consoleMessages.push({ type: msg.type(), text: msg.text() }));
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    const response = await page.goto(pageUrl, { waitUntil: "load" });

    try {
      // --- page loads cleanly -------------------------------------------
      assert.ok(response, "navigation produced a response");
      assert.equal(response.status(), 200, "page should return HTTP 200");
      checks.status = response.status();

      checks.title = await page.title();
      assert.equal(
        checks.title,
        "Multi-Keyword Values of Display: a span as a flex container",
        "page title should match",
      );

      // --- `#code` textarea ---------------------------------------------
      checks.codeCount = await page.locator("#code").count();
      assert.equal(checks.codeCount, 1, "#code textarea should exist exactly once");

      checks.codeValue = await page.locator("#code").inputValue();
      assert.equal(checks.codeValue, ORIGINAL_HTML, "#code should hold the original HTML snippet");

      // --- `#reset` button ----------------------------------------------
      checks.resetCount = await page.locator("#reset").count();
      assert.equal(checks.resetCount, 1, "#reset button should exist exactly once");
      assert.ok(await page.locator("#reset").isVisible(), "#reset should be visible");
      assert.ok(await page.locator("#reset").isEnabled(), "#reset should be enabled");

      // --- teaching point: the span renders as a flex container -----------
      checks.spanDisplay = await page
        .locator("section span.flex")
        .evaluate((el) => getComputedStyle(el).display);
      assert.equal(checks.spanDisplay, "flex", 'span with class "flex" should compute to display:flex');

      // --- editing `#code` live-updates the rendered section --------------
      await page.locator("#code").fill('<span class="flex">edited <em>content</em></span>');
      checks.afterEditCodeSectionHtml = await page.locator("section").innerHTML();
      assert.equal(
        checks.afterEditCodeSectionHtml,
        '<span class="flex">edited <em>content</em></span>',
        "section should reflect edits made in #code",
      );

      // --- editing the CSS textarea live-updates computed styles ----------
      await page.locator(".playable-css").fill(
        ".flex {\n  border: 5px solid #ccc;\n  display: flex;\n  justify-content: center;\n}",
      );
      checks.afterEditCssSpanJustify = await page
        .locator("section span.flex")
        .evaluate((el) => getComputedStyle(el).justifyContent);
      assert.equal(
        checks.afterEditCssSpanJustify,
        "center",
        "computed justify-content should follow the edited CSS",
      );

      // --- `#reset` restores HTML, CSS and rendering ----------------------
      await page.locator("#reset").click();
      checks.afterResetCodeValue = await page.locator("#code").inputValue();
      checks.afterResetCssValue = await page.locator(".playable-css").inputValue();
      checks.afterResetSectionHtml = await page.locator("section").innerHTML();
      checks.afterResetSpanDisplay = await page
        .locator("section span.flex")
        .evaluate((el) => getComputedStyle(el).display);
      checks.afterResetSpanJustify = await page
        .locator("section span.flex")
        .evaluate((el) => getComputedStyle(el).justifyContent);

      assert.equal(checks.afterResetCodeValue, ORIGINAL_HTML, "#reset should restore #code");
      assert.equal(checks.afterResetCssValue, ORIGINAL_CSS, "#reset should restore the CSS textarea");
      assert.equal(
        checks.afterResetSectionHtml,
        ORIGINAL_HTML,
        "#reset should restore the rendered section",
      );
      assert.equal(checks.afterResetSpanDisplay, "flex", "reset span should be a flex container again");
      assert.equal(
        checks.afterResetSpanJustify,
        "space-between",
        "reset should restore justify-content: space-between",
      );

      // --- collect unexpected runtime errors ------------------------------
      const errors = [
        ...pageErrors.map((text) => `pageerror: ${text}`),
        ...consoleMessages
          .filter((m) => m.type === "error")
          .map((m) => `console.error: ${m.text}`),
      ];
      checks.errorCount = errors.length;
      checks.errors = errors;
    } finally {
      // Always record evidence, pass or fail.
      await writeEvidence(page, checks, consoleMessages, pageErrors);
    }

    assert.deepEqual(checks.errors ?? [], [], "page should produce no unexpected errors");
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  console.log("R56-T026: all checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
