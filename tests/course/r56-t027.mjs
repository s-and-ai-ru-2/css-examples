#!/usr/bin/env node
/**
 * R56-T027 — Playwright regression check for grid/subgrid/gap.html
 *
 * Covers the #reset button and safe text/fixture rendering:
 *   - the subgrid fixture renders (a `.item` that is itself a grid whose
 *     tracks are inherited via `subgrid`);
 *   - the CSS textarea keeps its live-editing contract;
 *   - HTML injection payloads such as
 *     `<img src=x onerror="window.__xssFired = true">` typed into the HTML
 *     textarea never execute: grid/playable.js parses markup inertly and
 *     rebuilds it from an allowlist (event handlers and <script> dropped,
 *     plain text preserved via createTextNode);
 *   - #reset restores the original HTML fixture, CSS and rendering.
 *
 * Console-error policy: a resource-load error is expected while the
 * deliberately broken image from the XSS payload (`src=x`) is in the DOM;
 * every other console error or any pageerror fails the check.
 *
 * The check starts its own static HTTP server (node:http), runs in a fresh
 * Playwright browser context, writes evidence to work/R56-T027/post-check/
 * (override with EVIDENCE_DIR), and exits 1 on any failure.
 *
 * Usage: node tests/course/r56-t027.mjs
 */
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGE_PATH = "/grid/subgrid/gap.html";
const EVIDENCE_DIR = process.env.EVIDENCE_DIR
  ? path.resolve(ROOT, process.env.EVIDENCE_DIR)
  : path.join(ROOT, "work", "R56-T027", "post-check");

const XSS_PAYLOAD = '<img src=x onerror="window.__xssFired = true">';
const TEXT_PAYLOAD =
  '<div class="grid">hello <strong>world</strong></div><script>window.__xssFired = true</script>';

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
      assert.equal(checks.title, "Subgrid: gap inherited", "page title should match");

      // --- #reset button --------------------------------------------------
      checks.resetCount = await page.locator("#reset").count();
      assert.equal(checks.resetCount, 1, "#reset button should exist exactly once");
      assert.ok(await page.locator("#reset").isVisible(), "#reset should be visible");
      assert.ok(await page.locator("#reset").isEnabled(), "#reset should be enabled");

      // --- default subgrid fixture renders --------------------------------
      const codeTextarea = page.locator(".playable-html");
      const cssTextarea = page.locator(".playable-css");
      const preview = page.locator("section.preview");

      checks.originalCodeValue = await codeTextarea.inputValue();
      checks.originalCssValue = await cssTextarea.inputValue();
      checks.originalSectionHtml = await preview.innerHTML();

      checks.gridItemCount = await preview.locator(".grid .item").count();
      assert.equal(checks.gridItemCount, 1, "fixture should render one .grid .item");
      checks.itemDisplay = await preview
        .locator(".item")
        .evaluate((el) => getComputedStyle(el).display);
      assert.equal(checks.itemDisplay, "grid", ".item should be a grid container");
      checks.itemCols = await preview
        .locator(".item")
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
      assert.ok(
        checks.itemCols.startsWith("subgrid"),
        ".item tracks should be inherited from the parent via subgrid",
      );

      // --- CSS textarea live-editing contract ------------------------------
      await cssTextarea.fill(
        `${checks.originalCssValue}\n.grid { outline: 3px solid magenta; }`,
      );
      checks.outlineAfterCssEdit = await preview
        .locator(".grid")
        .evaluate((el) => getComputedStyle(el).outlineColor);
      assert.equal(
        checks.outlineAfterCssEdit,
        "rgb(255, 0, 255)",
        "CSS textarea edits should apply live",
      );

      // No console errors before the payload phase.
      const prePayloadErrors = consoleMessages.filter((m) => m.type === "error");
      assert.deepEqual(prePayloadErrors, [], "page should log no errors before the payload");

      // --- XSS regression: payload in the HTML textarea --------------------
      await page.evaluate(() => {
        window.__xssFired = false;
      });
      const errorCountBeforePayload = consoleMessages.filter((m) => m.type === "error").length;

      await codeTextarea.fill(XSS_PAYLOAD);
      await page.waitForTimeout(250);

      checks.xssFiredAfterPayload = await page.evaluate(() => window.__xssFired);
      assert.equal(checks.xssFiredAfterPayload, false, "onerror payload must not execute");
      checks.onerrorAttrCount = await preview.locator("[onerror]").count();
      assert.equal(checks.onerrorAttrCount, 0, "event handler attributes must be stripped");
      checks.scriptCount = await preview.locator("script").count();
      assert.equal(checks.scriptCount, 0, "<script> elements must be dropped");
      checks.imgCountAfterPayload = await preview.locator("img").count();
      assert.equal(checks.imgCountAfterPayload, 1, "allowed <img> markup should still render");
      checks.imgOnerror = await preview
        .locator("img")
        .first()
        .evaluate((el) => el.getAttribute("onerror"));
      assert.equal(checks.imgOnerror, null, "the rendered <img> must have no onerror attribute");

      // Expected: the payload's deliberately broken image logs a resource error.
      const payloadErrors = consoleMessages
        .filter((m) => m.type === "error")
        .slice(errorCountBeforePayload);
      checks.payloadConsoleErrors = payloadErrors;
      for (const err of payloadErrors) {
        assert.match(
          err.text,
          /Failed to load resource/,
          `unexpected console error during payload phase: ${err.text}`,
        );
      }

      // --- safe text rendering: payload with text and <script> -------------
      await codeTextarea.fill(TEXT_PAYLOAD);
      await page.waitForTimeout(100);
      checks.xssFiredAfterTextPayload = await page.evaluate(() => window.__xssFired);
      assert.equal(checks.xssFiredAfterTextPayload, false, "<script> payload must not execute");
      checks.sectionTextAfterTextPayload = await preview.evaluate((el) => el.textContent);
      assert.ok(
        checks.sectionTextAfterTextPayload.includes("hello world"),
        "fixture text should render as text (createTextNode path)",
      );
      checks.scriptCountAfterTextPayload = await preview.locator("script").count();
      assert.equal(checks.scriptCountAfterTextPayload, 0, "<script> must be dropped");

      // --- #reset restores HTML, CSS and rendering -------------------------
      const errorCountBeforeReset = consoleMessages.filter((m) => m.type === "error").length;
      await page.locator("#reset").click();

      checks.afterResetCodeValue = await codeTextarea.inputValue();
      checks.afterResetCssValue = await cssTextarea.inputValue();
      checks.afterResetSectionHtml = await preview.innerHTML();
      checks.afterResetGridItemCount = await preview.locator(".grid .item").count();
      checks.afterResetItemDisplay = await preview
        .locator(".item")
        .evaluate((el) => getComputedStyle(el).display);
      checks.afterResetOutline = await preview
        .locator(".grid")
        .evaluate((el) => getComputedStyle(el).outlineColor);

      assert.equal(
        checks.afterResetCodeValue,
        checks.originalCodeValue,
        "#reset should restore the HTML textarea",
      );
      assert.equal(
        checks.afterResetCssValue,
        checks.originalCssValue,
        "#reset should restore the CSS textarea",
      );
      assert.equal(
        checks.afterResetSectionHtml,
        checks.originalSectionHtml,
        "#reset should restore the rendered fixture",
      );
      assert.equal(checks.afterResetGridItemCount, 1, "#reset should restore .grid .item");
      assert.equal(checks.afterResetItemDisplay, "grid", "#reset should restore item display");
      assert.notEqual(
        checks.afterResetOutline,
        "rgb(255, 0, 255)",
        "#reset should remove the injected outline rule",
      );
      checks.xssStillFired = await page.evaluate(() => window.__xssFired);
      assert.equal(checks.xssStillFired, false, "no payload execution at any point");

      // No new console errors after reset (payload image is gone).
      const postResetErrors = consoleMessages
        .filter((m) => m.type === "error")
        .slice(errorCountBeforeReset);
      assert.deepEqual(postResetErrors, [], "no console errors after reset");

      // --- no unexpected runtime errors ------------------------------------
      checks.pageErrors = pageErrors;
      checks.consoleErrorCount = consoleMessages.filter((m) => m.type === "error").length;
      assert.deepEqual(pageErrors, [], "page should produce no pageerrors");
    } finally {
      // Always record evidence, pass or fail.
      await writeEvidence(page, checks, consoleMessages, pageErrors);
    }
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  console.log("R56-T027: all checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
