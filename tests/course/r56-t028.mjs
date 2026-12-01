#!/usr/bin/env node
/**
 * R56-T028 — Playwright browser regression check for learn/box-model/block.html
 *
 * Covers:
 *   - #reset restores the original HTML fixture, CSS and rendering;
 *   - prefers-reduced-motion: reduce emulation leaves all content and controls
 *     intact and usable (the page is static — no animations/transitions are
 *     present, and none are invented);
 *   - visible keyboard focus on every interactive control (the CSS textarea,
 *     the HTML textarea and #reset) at both a desktop (1280x900) and a
 *     narrow/mobile (375x667) viewport width.
 *
 * The check starts its own static HTTP server (node:http), runs in fresh
 * Playwright Chromium contexts, writes evidence to work/R56-T028/post-check/
 * (override with EVIDENCE_DIR), and exits 1 on any assertion failure or
 * unexpected pageerror / console error.
 *
 * Usage: node tests/course/r56-t028.mjs
 */
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PAGE_PATH = "/learn/box-model/block.html";
const EVIDENCE_DIR = process.env.EVIDENCE_DIR
  ? path.resolve(ROOT, process.env.EVIDENCE_DIR)
  : path.join(ROOT, "work", "R56-T028", "post-check");

const DESKTOP = { width: 1280, height: 900 };
const NARROW = { width: 375, height: 667 };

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

/** Collects every animation/transition/keyframes the page actually defines. */
function auditMotion() {
  const animated = [];
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== "none") {
      animated.push({ el: `${el.tagName.toLowerCase()}.${el.className}`, kind: "animation", value: cs.animationName });
    }
    const durations = cs.transitionDuration.split(",").map((v) => v.trim()).filter((v) => v !== "0s");
    if (durations.length > 0) {
      animated.push({ el: `${el.tagName.toLowerCase()}.${el.className}`, kind: "transition", value: cs.transitionDuration });
    }
  }
  const keyframes = [];
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule.type === CSSRule.KEYFRAMES_RULE) keyframes.push(rule.name);
      }
    } catch (e) {
      /* cross-origin sheet: ignore */
    }
  }
  const waapi = document.getAnimations ? document.getAnimations().map((a) => a.id || a.constructor.name) : [];
  return { animated, keyframes, waapi };
}

/** Snapshot of the rendered fixture and editor state. */
function snapshotState() {
  return {
    sectionHtml: document.querySelector("section.preview")?.innerHTML ?? null,
    cssValue: document.querySelector(".playable-css")?.value ?? null,
    htmlValue: document.querySelector(".playable-html")?.value ?? null,
    paragraphCount: document.querySelectorAll("section.preview p").length,
    listItemCount: document.querySelectorAll("section.preview li").length,
    resetVisible: !!document.getElementById("reset")?.offsetParent,
    editorHeading: document.querySelector("h4")?.textContent ?? null,
  };
}

/** Taps Tab and records each focus stop with its focus indicator. */
async function focusWalk(page) {
  const stops = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const hasOutline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || null,
        cls: typeof el.className === "string" ? el.className : null,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
        outlineColor: cs.outlineColor,
        boxShadow: cs.boxShadow,
        focusVisible: el.matches(":focus-visible"),
        visible: hasOutline || cs.boxShadow !== "none",
      };
    });
    if (!stop) break;
    stops.push(stop);
  }
  return stops;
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
  const lines = consoleMessages.map((m) => `[${m.phase}][${m.type}] ${m.text}`);
  if (lines.length === 0) lines.push("(no console messages)");
  for (const err of pageErrors) lines.push(`[pageerror] ${err}`);
  if (pageErrors.length === 0) lines.push("(no page errors)");
  await fs.writeFile(path.join(EVIDENCE_DIR, "console.log"), lines.join("\n") + "\n");
  console.log(`evidence written to ${path.relative(ROOT, EVIDENCE_DIR)}/`);
}

/** Shared assertions for "content and controls intact and usable". */
function assertUsable(checks, label) {
  assert.ok(checks.resetVisible, `${label}: #reset should be visible`);
  assert.equal(checks.paragraphCount, 2, `${label}: fixture should render two paragraphs`);
  assert.equal(checks.listItemCount, 3, `${label}: fixture should render three list items`);
  assert.equal(checks.editorHeading, "Interactive editor", `${label}: editor heading should be present`);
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

    // --- Context A: desktop, no motion preference -------------------------
    const desktop = await browser.newContext({ viewport: DESKTOP });
    const page = await desktop.newPage();
    page.on("console", (m) => consoleMessages.push({ phase: "desktop", type: m.type(), text: m.text() }));
    page.on("pageerror", (e) => pageErrors.push(`desktop: ${e}`));

    const response = await page.goto(pageUrl, { waitUntil: "load" });
    try {
      assert.ok(response, "navigation produced a response");
      assert.equal(response.status(), 200, "page should return HTTP 200");
      checks.status = response.status();

      checks.title = await page.title();
      assert.equal(checks.title, "Box Model: Block", "page title should match");

      // --- #reset button ---------------------------------------------------
      checks.resetCount = await page.locator("#reset").count();
      assert.equal(checks.resetCount, 1, "#reset button should exist exactly once");
      assert.ok(await page.locator("#reset").isVisible(), "#reset should be visible");
      assert.ok(await page.locator("#reset").isEnabled(), "#reset should be enabled");

      // --- fixture renders -------------------------------------------------
      checks.originalState = await page.evaluate(snapshotState);
      assert.equal(checks.originalState.paragraphCount, 2, "fixture should render two paragraphs");
      assert.equal(checks.originalState.listItemCount, 3, "fixture should render three list items");
      checks.blockDisplay = await page.locator("span.block").evaluate((el) => getComputedStyle(el).display);
      assert.equal(checks.blockDisplay, "block", ".block span should be display:block");
      checks.listDisplay = await page.locator("section.preview ul").evaluate((el) => getComputedStyle(el).display);
      assert.equal(checks.listDisplay, "flex", "ul should be display:flex");

      // --- page is static: no animations/transitions to respect ------------
      checks.desktopMotion = await page.evaluate(auditMotion);
      assert.deepEqual(checks.desktopMotion.animated, [], "page should define no animations or transitions");
      assert.deepEqual(checks.desktopMotion.keyframes, [], "page should define no @keyframes");
      assert.deepEqual(checks.desktopMotion.waapi, [], "page should run no Web Animations");

      // --- #reset: live CSS edit, HTML edit, then reset --------------------
      await page.locator(".playable-css").fill(
        `${checks.originalState.cssValue}\n.block { border-color: rgb(0, 128, 0); }`,
      );
      checks.afterCssEditBorder = await page.locator("span.block").evaluate((el) => getComputedStyle(el).borderColor);
      assert.equal(checks.afterCssEditBorder, "rgb(0, 128, 0)", "CSS textarea edits should apply live");

      await page.locator(".playable-html").fill("<p>edited fixture</p>");
      checks.afterHtmlEditSection = await page.locator("section.preview").innerHTML();
      assert.equal(checks.afterHtmlEditSection, "<p>edited fixture</p>", "HTML textarea edits should apply live");

      await page.locator("#reset").click();
      checks.afterReset = await page.evaluate(snapshotState);
      assert.equal(checks.afterReset.sectionHtml, checks.originalState.sectionHtml, "#reset should restore the fixture");
      assert.equal(checks.afterReset.cssValue, checks.originalState.cssValue, "#reset should restore the CSS textarea");
      assert.equal(checks.afterReset.htmlValue, checks.originalState.htmlValue, "#reset should restore the HTML textarea");
      checks.afterResetBorder = await page.locator("span.block").evaluate((el) => getComputedStyle(el).borderColor);
      assert.equal(checks.afterResetBorder, "rgb(0, 0, 255)", "#reset should remove the injected rule");

      // --- keyboard focus at desktop width (fresh page, no prior clicks) ---
      const desktopFocusPage = await desktop.newPage();
      desktopFocusPage.on("console", (m) => consoleMessages.push({ phase: "desktop-focus", type: m.type(), text: m.text() }));
      desktopFocusPage.on("pageerror", (e) => pageErrors.push(`desktop-focus: ${e}`));
      await desktopFocusPage.goto(pageUrl, { waitUntil: "load" });
      checks.desktopFocus = await focusWalk(desktopFocusPage);
      await desktopFocusPage.screenshot({ path: path.join(EVIDENCE_DIR, "desktop-focus.png"), fullPage: true });
      await desktopFocusPage.close();

      // --- Context B: narrow / mobile width --------------------------------
      const narrow = await browser.newContext({ viewport: NARROW });
      const narrowPage = await narrow.newPage();
      narrowPage.on("console", (m) => consoleMessages.push({ phase: "narrow", type: m.type(), text: m.text() }));
      narrowPage.on("pageerror", (e) => pageErrors.push(`narrow: ${e}`));
      await narrowPage.goto(pageUrl, { waitUntil: "load" });
      checks.narrowState = await narrowPage.evaluate(snapshotState);
      checks.narrowFocus = await focusWalk(narrowPage);
      await narrowPage.screenshot({ path: path.join(EVIDENCE_DIR, "narrow-focus.png"), fullPage: true });

      // --- Context C: prefers-reduced-motion: reduce -----------------------
      const reduced = await browser.newContext({ viewport: DESKTOP, reducedMotion: "reduce" });
      const reducedPage = await reduced.newPage();
      reducedPage.on("console", (m) => consoleMessages.push({ phase: "reduced", type: m.type(), text: m.text() }));
      reducedPage.on("pageerror", (e) => pageErrors.push(`reduced: ${e}`));
      await reducedPage.goto(pageUrl, { waitUntil: "load" });
      checks.reducedMediaMatches = await reducedPage.evaluate(
        () => matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      assert.equal(checks.reducedMediaMatches, true, "reduced-motion emulation should be active");
      checks.reducedMotion = await reducedPage.evaluate(auditMotion);
      assert.deepEqual(checks.reducedMotion.animated, [], "reduced-motion context should define no animations");
      checks.reducedState = await reducedPage.evaluate(snapshotState);
      assertUsable(checks.reducedState, "reduced-motion");

      // controls remain usable under reduce: live CSS edit + reset
      await reducedPage.locator(".playable-css").fill(
        `${checks.reducedState.cssValue}\n.block { border-color: rgb(0, 128, 0); }`,
      );
      checks.reducedAfterCssEditBorder = await reducedPage
        .locator("span.block")
        .evaluate((el) => getComputedStyle(el).borderColor);
      assert.equal(checks.reducedAfterCssEditBorder, "rgb(0, 128, 0)", "reduced-motion: CSS editing should still apply");
      await reducedPage.locator("#reset").click();
      checks.reducedAfterReset = await reducedPage.evaluate(snapshotState);
      assert.equal(
        checks.reducedAfterReset.sectionHtml,
        checks.reducedState.sectionHtml,
        "reduced-motion: #reset should restore the fixture",
      );
      await reducedPage.screenshot({ path: path.join(EVIDENCE_DIR, "reduced-motion.png"), fullPage: true });

      // --- focus indicators at both widths ---------------------------------
      for (const [label, stops] of [
        ["desktop", checks.desktopFocus],
        ["narrow", checks.narrowFocus],
      ]) {
        assert.ok(stops.length > 0, `${label}: Tab should move focus into the page`);
        for (const stop of stops) {
          assert.equal(
            stop.visible,
            true,
            `${label}: focus stop <${stop.tag}${stop.id ? "#" + stop.id : ""}> needs a visible focus indicator`,
          );
          assert.equal(stop.focusVisible, true, `${label}: focus stop should match :focus-visible`);
        }
        const reached = new Set(stops.map((s) => s.id || s.cls));
        assert.ok(reached.has("reset"), `${label}: Tab order should reach #reset`);
        assert.ok(
          [...reached].some((v) => v && v.includes("playable-css")),
          `${label}: Tab order should reach the CSS textarea`,
        );
        assert.ok(
          [...reached].some((v) => v && v.includes("playable-html")),
          `${label}: Tab order should reach the HTML textarea`,
        );
      }

      // --- no unexpected runtime errors ------------------------------------
      checks.pageErrors = pageErrors;
      checks.consoleErrorCount = consoleMessages.filter((m) => m.type === "error").length;
      assert.deepEqual(pageErrors, [], "page should produce no pageerrors");
      assert.deepEqual(
        consoleMessages.filter((m) => m.type === "error"),
        [],
        "page should log no console errors",
      );
    } finally {
      // Always record evidence, pass or fail.
      await writeEvidence(page, checks, consoleMessages, pageErrors);
    }
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  console.log("R56-T028: all checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});