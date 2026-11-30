import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const workDir = path.join(repoRoot, "work", "R56-T040");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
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

async function verifyChoiceSelection(page) {
  await page.waitForSelector("#example-choice-list");
  await page.waitForSelector("#output");
  await page.waitForSelector("#example-element");

  const initial = await page.$eval("#example-element", (el) => {
    const cs = getComputedStyle(el);
    return { fontStyle: cs.fontStyle, fontSize: cs.fontSize };
  });
  assert.equal(initial.fontStyle, "normal", "Expected initial font-style to be normal");

  const choices = page.locator("#example-choice-list .example-choice");
  await choices.nth(1).click();

  const afterClick = await page.evaluate(() => {
    const second = document.querySelectorAll("#example-choice-list .example-choice")[1];
    const el = document.getElementById("example-element");
    const cs = getComputedStyle(el);
    return {
      secondSelected: second.classList.contains("selected"),
      fontStyle: cs.fontStyle,
      fontSize: cs.fontSize,
    };
  });

  assert.equal(afterClick.secondSelected, true, "Expected clicked choice to become .selected");
  assert.equal(afterClick.fontStyle, "italic", "Expected #example-element font-style to update to italic");
  assert.equal(afterClick.fontSize, "32px", "Expected #example-element font-size to update to 32px");
  return { initial, afterClick };
}

async function run() {
  fs.mkdirSync(workDir, { recursive: true });
  const { server, baseUrl } = await startServer(repoRoot);
  const browser = await chromium.launch();
  const pageErrors = [];
  const results = {
    task: "R56-T040",
    page: "editable-samples-2/pages/font/index.html",
    toolVersions: {
      node: process.version,
      chromium: browser.version(),
    },
    baseline: "Clicking .example-choice updates .selected and applies font shorthand to #example-element inside #output.",
    checks: {},
  };

  try {
    // 1. Correct page must pass
    const correctCtx = await browser.newContext();
    const correctPage = await correctCtx.newPage();
    correctPage.on("pageerror", (err) => pageErrors.push(err.message));

    await correctPage.goto(`${baseUrl}/editable-samples-2/pages/font/index.html`, { waitUntil: "networkidle" });
    const correctState = await verifyChoiceSelection(correctPage);
    await correctPage.screenshot({ path: path.join(workDir, "correct.png"), fullPage: true });
    results.checks.correctPage = { ...correctState, passed: true };
    await correctCtx.close();

    // 2. Temporary mutated fixture (broken click binding in editable.js) must fail for intended reason
    const mutatedCtx = await browser.newContext();
    const mutatedPage = await mutatedCtx.newPage();
    mutatedPage.on("pageerror", (err) => pageErrors.push(err.message));

    const originalJs = fs.readFileSync(path.join(repoRoot, "editable-samples-2/js/editable.js"), "utf8");
    const mutatedJs = originalJs.replace(
      'exampleChoice.addEventListener("click", onChoose);',
      "// MUTATION: click listener deliberately removed",
    );
    assert.notEqual(mutatedJs, originalJs, "Fixture mutation must modify editable.js in memory");

    await mutatedPage.route("**/editable-samples-2/js/editable.js", (route) => {
      route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: mutatedJs,
      });
    });

    await mutatedPage.goto(`${baseUrl}/editable-samples-2/pages/font/index.html`, { waitUntil: "networkidle" });
    let mutationFailureMessage = null;
    try {
      await verifyChoiceSelection(mutatedPage);
    } catch (err) {
      mutationFailureMessage = err.message;
    }
    assert.ok(mutationFailureMessage, "Expected mutated fixture to fail verifyChoiceSelection");
    assert.match(
      mutationFailureMessage,
      /Expected clicked choice to become \.selected/,
      `Unexpected mutation failure reason: ${mutationFailureMessage}`,
    );
    await mutatedPage.screenshot({ path: path.join(workDir, "mutated-fixture.png"), fullPage: true });
    results.checks.mutatedFixture = {
      mutation: "Removed exampleChoice.addEventListener('click', onChoose) in temporary route fixture",
      failedAsExpected: true,
      failureMessage: mutationFailureMessage,
    };
    await mutatedCtx.close();

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    fs.writeFileSync(path.join(workDir, "evidence.json"), JSON.stringify(results, null, 2));
    console.log("R56-T040 PASS");
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T040 FAIL:", err);
  process.exit(1);
});
