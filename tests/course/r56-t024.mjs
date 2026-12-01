import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const screenshotDir = path.join(repoRoot, "work/R56-T024/screenshots");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".png": "image/png",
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

async function readDomState(page) {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll("section .box")];
    const items = [...document.querySelectorAll("section .box > div")].map((el) => el.textContent.trim());
    const cs = boxes[0] ? getComputedStyle(boxes[0]) : null;
    return {
      sectionCount: document.querySelectorAll("section").length,
      boxCount: boxes.length,
      items,
      rowGap: cs ? cs.rowGap : null,
      columnGap: cs ? cs.columnGap : null,
      cssValue: document.querySelector(".playable-css")?.value ?? "",
      htmlValue: document.querySelector("#code")?.value ?? "",
      listenerCount: window.__lifecycleProbe.listeners.length,
      timersCreated: window.__lifecycleProbe.timersCreated,
      activePageTimers: window.__lifecycleProbe.activeTimers.size,
      sectionMutations: window.__lifecycleProbe.sectionMutations,
      styleMutations: window.__lifecycleProbe.styleMutations,
    };
  });
}

async function run() {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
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

    await page.addInitScript(() => {
      const probe = {
        listeners: [],
        timersCreated: 0,
        activeTimers: new Set(),
        sectionMutations: 0,
        styleMutations: 0,
      };
      window.__lifecycleProbe = probe;

      const origAdd = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (!listener?.__isTestHarness) {
          const targetName = this === window ? "window" : this.id || this.className || this.tagName;
          probe.listeners.push({ target: targetName, type });
        }
        return origAdd.call(this, type, listener, options);
      };

      const origSetTimeout = window.setTimeout;
      const origClearTimeout = window.clearTimeout;
      window.setTimeout = function (fn, delay, ...args) {
        probe.timersCreated += 1;
        const id = origSetTimeout.call(
          this,
          (...cbArgs) => {
            probe.activeTimers.delete(id);
            return typeof fn === "function" ? fn(...cbArgs) : undefined;
          },
          delay,
          ...args,
        );
        probe.activeTimers.add(id);
        return id;
      };
      window.clearTimeout = function (id) {
        probe.activeTimers.delete(id);
        return origClearTimeout.call(this, id);
      };

      const origSetInterval = window.setInterval;
      window.setInterval = function (...args) {
        probe.timersCreated += 1;
        const id = origSetInterval.apply(this, args);
        probe.activeTimers.add(id);
        return id;
      };
    });

    await page.goto(`${baseUrl}/box-alignment/flexbox/gap.html`, { waitUntil: "networkidle" });

    // Attach MutationObservers to track exact DOM updates on <section> and <style class="editable">
    await page.evaluate(() => {
      const probe = window.__lifecycleProbe;
      const sectionObserver = new MutationObserver((records) => {
        if (records.length > 0) probe.sectionMutations += 1;
      });
      sectionObserver.observe(document.querySelector("section"), { childList: true });

      const styleObserver = new MutationObserver((records) => {
        if (records.length > 0) probe.styleMutations += 1;
      });
      styleObserver.observe(document.querySelector("style.editable"), { childList: true, characterData: true, subtree: true });
      window.__testObservers = [sectionObserver, styleObserver];
    });

    const initial = await readDomState(page);
    assert.equal(initial.sectionCount, 1);
    assert.equal(initial.boxCount, 1);
    assert.deepEqual(initial.items, ["One", "Two", "Three", "Four", "Five", "Six"]);
    assert.equal(initial.rowGap, "10px");
    assert.equal(initial.columnGap, "38.4px");
    assert.equal(initial.listenerCount, 4, "Expected exactly 4 initial event listeners");
    assert.equal(initial.timersCreated, 0, "Expected 0 page timers at baseline");
    await page.screenshot({ path: path.join(screenshotDir, "01-initial.png"), fullPage: true });

    // Interaction Cycle 1: edit CSS & #code, verify single DOM update, then click #reset
    const mutationsBefore1 = await page.evaluate(() => ({
      s: window.__lifecycleProbe.sectionMutations,
      c: window.__lifecycleProbe.styleMutations,
    }));

    await page.locator(".playable-css").fill(".box { display: flex; flex-wrap: wrap; row-gap: 20px; column-gap: 30px; } .box > * { flex: 1; }");
    await page.locator("#code").fill('<div class="box"><div>Alpha</div><div>Beta</div></div>');

    const afterEdit1 = await readDomState(page);
    assert.equal(afterEdit1.boxCount, 1, "Cycle 1 edit must produce exactly 1 .box");
    assert.deepEqual(afterEdit1.items, ["Alpha", "Beta"]);
    assert.equal(afterEdit1.rowGap, "20px");
    assert.equal(afterEdit1.columnGap, "30px");
    assert.equal(afterEdit1.listenerCount, 4, "No extra listeners after Cycle 1 edit");
    assert.equal(afterEdit1.timersCreated, 0, "No extra timers after Cycle 1 edit");
    assert.equal(afterEdit1.sectionMutations - mutationsBefore1.s, 2, "Exactly 1 section update per input fill");
    assert.equal(afterEdit1.styleMutations - mutationsBefore1.c, 2, "Exactly 1 style update per input fill");
    await page.screenshot({ path: path.join(screenshotDir, "02-after-first-edit.png"), fullPage: true });

    await page.locator("#reset").click();
    const afterReset1 = await readDomState(page);
    assert.equal(afterReset1.boxCount, 1);
    assert.deepEqual(afterReset1.items, ["One", "Two", "Three", "Four", "Five", "Six"]);
    assert.equal(afterReset1.rowGap, "10px");
    assert.equal(afterReset1.columnGap, "38.4px");
    assert.equal(afterReset1.listenerCount, 4, "No extra listeners after Cycle 1 reset");

    // Interaction Cycle 2 (Repeated initialization via load + repeated edits + repeated #reset)
    await page.evaluate(() => {
      window.dispatchEvent(new Event("load"));
      window.dispatchEvent(new Event("load"));
    });

    const beforeCycle2 = await page.evaluate(() => ({
      s: window.__lifecycleProbe.sectionMutations,
      c: window.__lifecycleProbe.styleMutations,
    }));

    await page.locator(".playable-css").fill(".box { display: flex; flex-wrap: wrap; row-gap: 16px; column-gap: 24px; } .box > * { flex: 1; }");
    await page.locator("#code").fill('<div class="box"><div>First</div><div>Second</div><div>Third</div></div>');

    const afterEdit2 = await readDomState(page);
    assert.equal(afterEdit2.boxCount, 1, "Cycle 2 edit must not duplicate .box nodes");
    assert.deepEqual(afterEdit2.items, ["First", "Second", "Third"]);
    assert.equal(afterEdit2.rowGap, "16px");
    assert.equal(afterEdit2.columnGap, "24px");
    assert.equal(afterEdit2.sectionMutations - beforeCycle2.s, 2, "Repeated interaction must fire once per edit");
    assert.equal(afterEdit2.styleMutations - beforeCycle2.c, 2, "Repeated interaction must update style once per edit");

    const beforeReset2 = await page.evaluate(() => window.__lifecycleProbe.sectionMutations);
    await page.locator("#reset").click();
    const afterReset2 = await readDomState(page);
    assert.equal(afterReset2.boxCount, 1, "Repeated reset must produce exactly 1 .box");
    assert.deepEqual(afterReset2.items, ["One", "Two", "Three", "Four", "Five", "Six"]);
    assert.equal(afterReset2.rowGap, "10px");
    assert.equal(afterReset2.columnGap, "38.4px");
    assert.equal(afterReset2.sectionMutations - beforeReset2, 1, "Repeated #reset click must trigger exactly 1 section update");
    assert.equal(afterReset2.listenerCount, 4, "Repeated cycle must keep exact listener count = 4");
    assert.equal(afterReset2.timersCreated, 0, "Repeated cycle must create 0 page timers");

    await page.screenshot({ path: path.join(screenshotDir, "03-after-repeated-reset.png"), fullPage: true });

    // Isolated test-harness cleanup verification (listeners, observers, timers)
    const cleanupResult = await page.evaluate(() => {
      const resetEl = document.getElementById("reset");
      const activeTestListeners = new Set();
      const activeTestTimers = new Set();

      const harnessListener = () => {};
      harnessListener.__isTestHarness = true;
      resetEl.addEventListener("click", harnessListener);
      activeTestListeners.add(harnessListener);

      const timerId = window.setTimeout(() => {
        activeTestTimers.delete(timerId);
      }, 60_000);
      activeTestTimers.add(timerId);

      // Clean up harness resources
      resetEl.removeEventListener("click", harnessListener);
      activeTestListeners.delete(harnessListener);
      window.clearTimeout(timerId);
      activeTestTimers.delete(timerId);
      for (const obs of window.__testObservers) obs.disconnect();

      return {
        remainingHarnessListeners: activeTestListeners.size,
        remainingHarnessTimers: activeTestTimers.size,
        remainingPageTimers: window.__lifecycleProbe.activeTimers.size,
      };
    });
    assert.equal(cleanupResult.remainingHarnessListeners, 0, "Cleanup must leave 0 active test listeners");
    assert.equal(cleanupResult.remainingHarnessTimers, 0, "Cleanup must leave 0 active test timers");
    assert.equal(cleanupResult.remainingPageTimers, 0, "Cleanup must leave 0 active page timers");

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join("; ")}`);
    assert.deepEqual(httpErrors, [], `Unexpected HTTP errors: ${httpErrors.join("; ")}`);

    console.log("R56-T024 PASSED:", {
      initialListenerCount: initial.listenerCount,
      finalListenerCount: afterReset2.listenerCount,
      pageTimersCreated: afterReset2.timersCreated,
      finalBoxes: afterReset2.boxCount,
      finalItems: afterReset2.items.length,
      reset2SectionUpdates: afterReset2.sectionMutations - beforeReset2,
      cleanupResult,
    });
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T024 FAILED:", err);
  process.exitCode = 1;
});
