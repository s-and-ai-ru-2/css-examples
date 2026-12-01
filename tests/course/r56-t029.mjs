#!/usr/bin/env node
/**
 * R56-T029 — Playwright browser regression check for learn/tasks/grid/grid1.html
 *
 * Guards the main visible behaviour of the "Grid Layout One" learner task:
 *   - the page loads with #reset and four grid items rendered;
 *   - the baseline (empty `.grid {}` rule) stacks the items in one column;
 *   - editing the CSS textarea to a real grid declaration changes the layout
 *     measurably (three columns, 20px gap, items 1-3 on one row);
 *   - #reset restores both the editor text and the exact baseline geometry.
 *
 * Any pageerror, error-level console message, or failed local request
 * (status >= 400) fails the check.
 *
 * The target path defaults to /learn/tasks/grid/grid1.html and can be
 * overridden with TEST_TARGET_PATH (used to run the check against a
 * deliberately mutated fixture).
 *
 * The check starts its own static HTTP server (node:http) on 127.0.0.1 with
 * an ephemeral port, waits for readiness, runs in a fresh Playwright Chromium
 * context, writes screenshots to work/R56-T029/ (override with EVIDENCE_DIR),
 * and always closes the browser and server in a `finally` block.
 *
 * Usage: node tests/course/r56-t029.mjs
 */
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TARGET_PATH = process.env.TEST_TARGET_PATH || "/learn/tasks/grid/grid1.html";
const EVIDENCE_DIR = process.env.EVIDENCE_DIR
  ? path.resolve(ROOT, process.env.EVIDENCE_DIR)
  : path.join(ROOT, "work", "R56-T029");

const ORIGINAL_CSS = ".grid {\n\n}\n";
const SOLUTION_CSS = ".grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr;\n  gap: 20px;\n}";
const ITEM_TEXTS = ["One", "Two", "Three", "Four"];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".md": "text/markdown; charset=utf-8",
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

/** Measured grid geometry: container display/tracks/gap plus item boxes. */
function readGeometry() {
  const grid = document.querySelector("section.preview .grid");
  const cs = getComputedStyle(grid);
  const round = (n) => Math.round(n * 100) / 100;
  return {
    display: cs.display,
    gridTemplateColumns: cs.gridTemplateColumns,
    gap: cs.gap,
    rowGap: cs.rowGap,
    columnGap: cs.columnGap,
    gridWidth: round(grid.getBoundingClientRect().width),
    items: [...grid.children].map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim(), x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) };
    }),
  };
}

async function run() {
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });

  const server = await startServer();
  const port = server.address().port;
  const pageUrl = `http://127.0.0.1:${port}${TARGET_PATH}`;
  console.log(`static server ready: ${pageUrl}`);

  const consoleMessages = [];
  const pageErrors = [];
  const failedRequests = [];
  let browser;

  try {
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();

    page.on("console", (msg) => consoleMessages.push({ type: msg.type(), text: msg.text() }));
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        failedRequests.push({ url: res.url(), status: res.status() });
      }
    });

    const response = await page.goto(pageUrl, { waitUntil: "load" });

    // --- page loads cleanly ----------------------------------------------
    assert.ok(response, "navigation produced a response");
    assert.equal(response.status(), 200, `page should return HTTP 200 (got ${response.status()})`);
    assert.equal(await page.title(), "Grid: task 1", "page title should match");

    // --- #reset and the four grid items -----------------------------------
    assert.equal(await page.locator("#reset").count(), 1, "#reset button should exist exactly once");
    assert.ok(await page.locator("#reset").isVisible(), "#reset should be visible");
    assert.ok(await page.locator("#reset").isEnabled(), "#reset should be enabled");

    const cssTextarea = page.locator(".playable-css");
    const htmlTextarea = page.locator(".playable-html");

    const originalCss = await cssTextarea.inputValue();
    const originalHtml = await htmlTextarea.inputValue();
    assert.equal(originalCss, ORIGINAL_CSS, "the editable CSS rule should start empty");
    assert.ok(originalHtml.includes('class="grid"'), "the HTML textarea should hold the grid fixture");

    const baseline = await page.evaluate(readGeometry);
    assert.deepEqual(
      baseline.items.map((i) => i.text),
      ITEM_TEXTS,
      "the grid should render the four labelled items",
    );

    // Baseline: empty rule => block container, items stacked in one column.
    assert.equal(baseline.display, "block", "baseline .grid should be display:block (empty rule)");
    assert.equal(baseline.gridTemplateColumns, "none", "baseline .grid should have no grid tracks");
    for (let i = 1; i < baseline.items.length; i++) {
      assert.equal(baseline.items[i].x, baseline.items[0].x, "baseline items should share one column (same x)");
      assert.ok(baseline.items[i].y > baseline.items[i - 1].y, "baseline items should stack vertically (increasing y)");
    }

    await page.screenshot({ path: path.join(EVIDENCE_DIR, "01-baseline.png"), fullPage: true });

    // --- editing the CSS textarea changes the layout measurably -----------
    await cssTextarea.fill(SOLUTION_CSS);
    const modified = await page.evaluate(readGeometry);

    assert.equal(modified.display, "grid", "edited .grid should become display:grid");
    assert.equal(modified.gap, "20px", "edited .grid should use a 20px gap");
    assert.equal(
      modified.gridTemplateColumns.split(" ").length,
      3,
      `edited .grid should have three column tracks (got ${modified.gridTemplateColumns})`,
    );
    assert.equal(modified.items[1].y, modified.items[0].y, "items One and Two should share the first row");
    assert.equal(modified.items[2].y, modified.items[0].y, "items One and Three should share the first row");
    assert.ok(modified.items[1].x > modified.items[0].x, "item Two should sit to the right of item One");
    assert.ok(modified.items[2].x > modified.items[1].x, "item Three should sit to the right of item Two");
    assert.ok(modified.items[3].y > modified.items[0].y, "item Four should wrap onto a second row");
    assert.notDeepEqual(modified, baseline, "the grid layout should change measurably after the edit");

    await page.screenshot({ path: path.join(EVIDENCE_DIR, "02-modified.png"), fullPage: true });

    // --- #reset restores editor text and exact baseline geometry ----------
    await page.locator("#reset").click();

    assert.equal(await cssTextarea.inputValue(), originalCss, "#reset should restore the CSS textarea to its original value");
    assert.equal(await htmlTextarea.inputValue(), originalHtml, "#reset should restore the HTML textarea to its original value");

    const afterReset = await page.evaluate(readGeometry);
    assert.deepEqual(afterReset, baseline, "#reset should restore the exact baseline grid geometry");

    await page.screenshot({ path: path.join(EVIDENCE_DIR, "03-reset.png"), fullPage: true });

    // --- no runtime errors, console errors, or failed local requests ------
    assert.deepEqual(pageErrors, [], "page should produce no pageerrors");
    assert.deepEqual(
      consoleMessages.filter((m) => m.type === "error"),
      [],
      `page should log no console errors (got ${JSON.stringify(consoleMessages.filter((m) => m.type === "error"))})`,
    );
    assert.deepEqual(failedRequests, [], `page should make no failed local requests (got ${JSON.stringify(failedRequests)})`);

    console.log("R56-T029: all checks passed");
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});