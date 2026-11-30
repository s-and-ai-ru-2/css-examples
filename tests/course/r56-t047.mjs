// R56-T047 — Respect motion and focus preferences: learn/inspecting
//
// Page: learn/inspecting/inspecting.html
// Entry point: serve the repository root over local HTTP and open
//   /learn/inspecting/inspecting.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r56-t047.mjs
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// the page is static — no element has an animation or a transition,
// and it has no focusable controls at all. So there is no motion to
// reduce and no built-in control to focus. This test records that
// baseline and regresses on it:
//   * with prefers-reduced-motion emulated, the layout is identical
//     to the default layout — all information and controls stay usable;
//   * at 1280px and at 390px wide, the two boxes keep their expected
//     widths (box-sizing is what makes them differ: .box1 is
//     content-box, 400px + padding + border; .box2 is border-box,
//     400px in total), the text stays visible and nothing is clipped
//     away. Note: the boxes are fixed 400px wide, so at 390px they
//     overflow the viewport by design — the content stays reachable
//     by horizontal scrolling, which is the baseline behaviour.
//   * keyboard focus is not suppressed by the page: a probe control
//     added in the test (not in the source) receives Tab focus and
//     keeps a visible focus outline at both widths. The page has no
//     outline: none rule, so the browser's focus indicator is intact.
//
// No source file was changed for this task.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R56-T047");
const pagePath = "/learn/inspecting/inspecting.html";

const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
};

const results = [];
function check(name, actual, expected) {
  const pass = actual === expected;
  results.push({ name, actual, expected, pass });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  return pass;
}

let failures = 0;
let server;
let browser;
try {
  fs.mkdirSync(workDir, { recursive: true });

  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
    const file = path.resolve(repoRoot, urlPath === "" ? "index.html" : urlPath);
    if (!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}${pagePath}`;

  browser = await chromium.launch();

  const measure = (page) =>
    page.evaluate(() => {
      let animated = 0;
      document.querySelectorAll("*").forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none" || parseFloat(cs.transitionDuration) > 0) animated++;
      });
      const box1 = getComputedStyle(document.querySelector(".box1"));
      const box2 = getComputedStyle(document.querySelector(".box2"));
      const outlineSuppressed = [...document.styleSheets].some((sheet) => {
        try {
          return [...sheet.cssRules].some((r) => r.style && r.style.outlineStyle === "none");
        } catch {
          return false;
        }
      });
      return {
        animatedElements: animated,
        focusableControls: document.querySelectorAll("a, button, input, textarea, select, [tabindex]").length,
        box1Width: box1.width,
        box1BoxSizing: box1.boxSizing,
        box2Width: box2.width,
        box2BoxSizing: box2.boxSizing,
        specialColor: getComputedStyle(document.querySelector(".special")).color,
        containerScrollWidth: document.querySelector(".container").scrollWidth,
        outlineSuppressed,
        textVisible: document.body.innerText.includes("Veggies es bonus vobis"),
      };
    });

  // Default layout, wide viewport.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") pageErrors.push(msg.text());
    });
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(400);
    const m = await measure(page);
    if (!check("default: no animated elements (page is static)", m.animatedElements, 0)) failures++;
    if (!check("default: page has no focusable controls", m.focusableControls, 0)) failures++;
    if (!check("default: .box1 is content-box 400px", `${m.box1BoxSizing} ${m.box1Width}`, "content-box 400px")) failures++;
    if (!check("default: .box2 is border-box 400px", `${m.box2BoxSizing} ${m.box2Width}`, "border-box 400px")) failures++;
    if (!check("default: .special is orange", m.specialColor, "rgb(255, 165, 0)")) failures++;
    if (!check("default: main text is visible", m.textVisible, true)) failures++;
    if (!check("default: page does not suppress focus outlines", m.outlineSuppressed, false)) failures++;
    if (pageErrors.length > 0) {
      failures++;
      console.log(`FAIL default: unexpected page errors: ${JSON.stringify(pageErrors)}`);
    } else {
      console.log("PASS default: no unexpected page errors");
    }
    results.push({ name: "default: no unexpected page errors", actual: pageErrors, expected: [], pass: pageErrors.length === 0 });
    await page.screenshot({ path: path.join(workDir, "default-1280.png") });
    await ctx.close();
  }

  // Reduced motion, wide and narrow: layout must be identical.
  for (const width of [1280, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(400);
    const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!check(`reduced-motion @${width}px: media query matches`, reduced, true)) failures++;
    const m = await measure(page);
    if (!check(`reduced-motion @${width}px: no animated elements`, m.animatedElements, 0)) failures++;
    if (!check(`reduced-motion @${width}px: .box1 still content-box 400px`, `${m.box1BoxSizing} ${m.box1Width}`, "content-box 400px")) failures++;
    if (!check(`reduced-motion @${width}px: .box2 still border-box 400px`, `${m.box2BoxSizing} ${m.box2Width}`, "border-box 400px")) failures++;
    if (!check(`reduced-motion @${width}px: main text still visible`, m.textVisible, true)) failures++;
    // The boxes are fixed 400px wide, so at 390px they overflow the
    // viewport by design — the baseline page is not responsive at that
    // width. What matters is that the content is still there and
    // reachable by scrolling, not clipped away or hidden.
    if (!check(`reduced-motion @${width}px: content still reachable (scrollable)`, m.containerScrollWidth >= 400, true)) failures++;

    // Keyboard focus: the page itself has no focusable control, so use
    // a probe control added only inside this test run. It must receive
    // Tab focus and keep a visible outline at this width.
    await page.evaluate(() => {
      const probe = document.createElement("a");
      probe.href = "#";
      probe.id = "focus-probe";
      probe.textContent = "focus probe";
      document.querySelector(".container").appendChild(probe);
    });
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      return {
        focusedId: el.id,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
      };
    });
    if (!check(`focus @${width}px: Tab lands on the probe control`, focus.focusedId, "focus-probe")) failures++;
    if (!check(`focus @${width}px: outline is not none`, focus.outlineStyle !== "none", true)) failures++;
    if (!check(`focus @${width}px: outline has width`, focus.outlineWidth !== "0px", true)) failures++;
    if (pageErrors.length > 0) {
      failures++;
      console.log(`FAIL reduced-motion @${width}px: unexpected page errors: ${JSON.stringify(pageErrors)}`);
    } else {
      console.log(`PASS reduced-motion @${width}px: no unexpected page errors`);
    }
    results.push({ name: `reduced-motion @${width}px: no unexpected page errors`, actual: pageErrors, expected: [], pass: pageErrors.length === 0 });
    await page.screenshot({ path: path.join(workDir, `reduced-motion-${width}.png`) });
    await ctx.close();
  }
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R56-T047",
  page: pagePath,
  command: "node tests/course/r56-t047.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "Page is static: no animations, no transitions, no focusable controls. Reduced-motion emulation leaves the layout unchanged; focus is not suppressed by the page. No source change.",
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R56-T047 evidence\n\nPage: \`learn/inspecting/inspecting.html\`\nRun: \`node tests/course/r56-t047.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nBaseline: the page is static — no animations, no transitions, and\nno focusable controls. Reduced-motion emulation was checked at\n1280px and 390px: layout, box widths and text are identical to\nthe default layout. Keyboard focus was checked with a probe\ncontrol added only inside the test run (the source has none):\nTab reaches it and its outline stays visible at both widths.\nThe page has no outline: none rule.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the screenshots.\n`
);
console.log(report.passed ? "R56-T047: PASS" : "R56-T047: FAIL");
process.exit(report.passed ? 0 : 1);
