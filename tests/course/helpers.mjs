import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import playwrightPackage from "playwright/package.json" with { type: "json" };

export const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
};

function startServer() {
  const server = createServer(async (request, response) => {
    const pathname = decodeURIComponent(
      new URL(request.url, "http://127.0.0.1").pathname,
    );
    const filePath = path.resolve(repositoryRoot, `.${pathname}`);

    if (!filePath.startsWith(`${repositoryRoot}${path.sep}`)) {
      response.writeHead(403).end("Forbidden");
      return;
    }

    try {
      const contents = await readFile(filePath);
      response.writeHead(200, {
        "content-type": contentTypes[path.extname(filePath)] ?? "application/octet-stream",
      });
      response.end(contents);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function formatReport(id, input, baseline, expected, actual, browserErrors, error) {
  const lines = [
    `# ${id} browser check`,
    "",
    `- Node: ${process.version}`,
    `- Playwright: ${playwrightPackage.version}`,
    `- Browser: ${actual.browserVersion ?? "not launched"}`,
    "",
    "## Input",
    "",
    "```json",
    JSON.stringify(input, null, 2),
    "```",
    "",
    "## Baseline",
    "",
    "```json",
    JSON.stringify(baseline, null, 2),
    "```",
    "",
    "## Expected",
    "",
    "```json",
    JSON.stringify(expected, null, 2),
    "```",
    "",
    "## Actual",
    "",
    "```json",
    JSON.stringify(actual, null, 2),
    "```",
    "",
    "## Unexpected page errors",
    "",
    browserErrors.length ? browserErrors.map((message) => `- ${message}`).join("\n") : "None.",
    "",
    "## Result",
    "",
    error ? `Failed: ${error.stack ?? error.message}` : "Passed.",
    "",
  ];

  return lines.join("\n");
}

export async function runCourseCheck({ id, input, baseline, expected, run }) {
  const outputDirectory = path.join(repositoryRoot, "work", id);
  const actual = {};
  const browserErrors = [];
  const contexts = [];
  let server;
  let browser;
  let failure;

  await mkdir(outputDirectory, { recursive: true });

  try {
    server = await startServer();
    const address = server.address();
    const origin = `http://127.0.0.1:${address.port}`;
    browser = await chromium.launch({ headless: true });
    actual.browserVersion = browser.version();

    const createContext = async (options = {}) => {
      const context = await browser.newContext(options);
      contexts.push(context);
      return context;
    };
    const createPage = async (context) => {
      const page = await context.newPage();
      page.on("pageerror", (error) => browserErrors.push(error.stack ?? error.message));
      return page;
    };

    await run({
      origin,
      browser,
      actual,
      createContext,
      createPage,
      assertNoPageErrors: () => assert.deepEqual(browserErrors, []),
    });
  } catch (error) {
    failure = error;
  } finally {
    await Promise.all(contexts.map((context) => context.close().catch(() => {})));
    await browser?.close().catch(() => {});
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    await writeFile(
      path.join(outputDirectory, "results.md"),
      formatReport(id, input, baseline, expected, actual, browserErrors, failure),
    );
  }

  if (failure) throw failure;
}
