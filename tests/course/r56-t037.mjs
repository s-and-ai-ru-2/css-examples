import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const workDir = path.join(repoRoot, "work", "R56-T037");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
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

async function run() {
  fs.mkdirSync(workDir, { recursive: true });
  const { server, baseUrl } = await startServer(repoRoot);
  const browser = await chromium.launch();
  const pageErrors = [];
  const results = {
    task: "R56-T037",
    page: "flexbox/use-cases/cards.html",
    toolVersions: {
      node: process.version,
      chromium: browser.version(),
    },
    inputs: {
      url: `${baseUrl}/flexbox/use-cases/cards.html`,
      anchors: ["#code", "#reset"],
      cssEdit: ".card { display: flex; flex-direction: column; }\n.card .content { flex: 0 0 auto; }",
      htmlEdit: "<div class=\"cards\"><div class=\"card\"><div class=\"content\"><p>Single card only.</p></div><footer>Solo Footer</footer></div></div>",
    },
    baseline: {
      observed: "cards.html already renders equal-height cards with bottom-aligned footers and working #code/#reset controls.",
    },
    checks: {},
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/flexbox/use-cases/cards.html`, { waitUntil: "networkidle" });
    await page.waitForSelector("#code");
    await page.waitForSelector("#reset");

    const initialMetrics = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("section .card")];
      const footers = [...document.querySelectorAll("section .card footer")];
      return {
        cardCount: cards.length,
        cardHeights: cards.map((c) => Math.round(c.getBoundingClientRect().height)),
        footerBottoms: footers.map((f) => Math.round(f.getBoundingClientRect().bottom)),
        cardDisplay: getComputedStyle(cards[0]).display,
        contentFlexGrow: getComputedStyle(cards[0].querySelector(".content")).flexGrow,
      };
    });

    assert.equal(initialMetrics.cardCount, 2, "Expected 2 cards");
    assert.equal(initialMetrics.cardDisplay, "flex", "Expected .card display to be flex");
    assert.equal(initialMetrics.contentFlexGrow, "1", "Expected .card .content flex-grow to be 1");
    assert.equal(
      initialMetrics.cardHeights[0],
      initialMetrics.cardHeights[1],
      "Expected both cards to have equal height",
    );
    assert.equal(
      initialMetrics.footerBottoms[0],
      initialMetrics.footerBottoms[1],
      "Expected both card footers to align at the bottom",
    );
    await page.screenshot({ path: path.join(workDir, "initial.png"), fullPage: true });

    // Edit .playable-css to disable flex-grow on .content
    await page.fill(".playable-css", ".card { display: flex; flex-direction: column; }\n.card .content { flex: 0 0 auto; }");
    const editedMetrics = await page.evaluate(() => {
      const footers = [...document.querySelectorAll("section .card footer")];
      return {
        footerBottoms: footers.map((f) => Math.round(f.getBoundingClientRect().bottom)),
      };
    });
    assert.ok(
      editedMetrics.footerBottoms[0] < editedMetrics.footerBottoms[1],
      "Expected first card footer to move up when flex-grow is 0",
    );
    await page.screenshot({ path: path.join(workDir, "edited.png"), fullPage: true });

    // Edit #code (playable-html) to inject a single card
    await page.fill("#code", "<div class=\"cards\"><div class=\"card\"><div class=\"content\"><p>Single card only.</p></div><footer>Solo Footer</footer></div></div>");
    const htmlEditCount = await page.evaluate(() =>
      document.querySelectorAll("section .card").length,
    );
    assert.equal(htmlEditCount, 1, "Expected #code HTML edit to render exactly 1 card");
    await page.screenshot({ path: path.join(workDir, "html-edited.png"), fullPage: true });

    // Click #reset to restore
    await page.click("#reset");
    const resetMetrics = await page.evaluate(() => {
      const footers = [...document.querySelectorAll("section .card footer")];
      return {
        cardCount: document.querySelectorAll("section .card").length,
        footerBottoms: footers.map((f) => Math.round(f.getBoundingClientRect().bottom)),
      };
    });
    assert.equal(resetMetrics.cardCount, 2, "Expected #reset to restore 2 cards");
    assert.equal(
      resetMetrics.footerBottoms[0],
      resetMetrics.footerBottoms[1],
      "Expected #reset to restore aligned card footers",
    );

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    results.checks = { initialMetrics, editedMetrics, htmlEditCount, resetMetrics, passed: true };
    fs.writeFileSync(path.join(workDir, "evidence.json"), JSON.stringify(results, null, 2));
    console.log("R56-T037 PASS");
    await context.close();
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("R56-T037 FAIL:", err);
  process.exit(1);
});
