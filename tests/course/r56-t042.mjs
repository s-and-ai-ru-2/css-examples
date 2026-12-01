import assert from "node:assert/strict";
import { runCourseCheck } from "./helpers.mjs";

const id = "R56-T042";

await runCourseCheck({
  id,
  input: {
    page: "learn/media-queries/or.html",
    viewports: ["360x800", "1280x800"],
  },
  baseline: {
    viewportResults: [
      { width: 360, documentWidth: 360, bodyColor: "rgb(0, 0, 0)", paragraphs: 2 },
      { width: 1280, documentWidth: 1280, bodyColor: "rgb(0, 0, 255)", paragraphs: 2 },
    ],
    horizontalOverflow: false,
    contentOrderPreserved: true,
  },
  expected: {
    horizontalOverflow: false,
    paragraphs: 2,
    contentOrderPreserved: true,
    bodyColorAtPortraitMobile: "rgb(0, 0, 0)",
    bodyColorAtWideViewport: "rgb(0, 0, 255)",
  },
  run: async ({ origin, createContext, createPage, actual, assertNoPageErrors }) => {
    const context = await createContext();
    const results = [];

    for (const width of [360, 1280]) {
      const page = await createPage(context);
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${origin}/learn/media-queries/or.html`);
      const rendered = await page.evaluate(() => ({
        bodyColor: getComputedStyle(document.body).color,
        documentWidth: document.documentElement.scrollWidth,
        paragraphCount: document.querySelectorAll("body > p").length,
        paragraphStarts: [...document.querySelectorAll("body > p")].map((paragraph) =>
          paragraph.textContent.trim().slice(0, 32),
        ),
        viewportWidth: window.innerWidth,
      }));

      results.push(rendered);
      assert.equal(rendered.viewportWidth, width);
      assert.ok(
        rendered.documentWidth <= width,
        `document width ${rendered.documentWidth}px should fit within ${width}px`,
      );
      assert.equal(rendered.paragraphCount, 2);
      assert.match(rendered.paragraphStarts[0], /^One November night/);
      assert.match(rendered.paragraphStarts[1], /^Before that night/);
      assert.equal(rendered.bodyColor, width === 360 ? "rgb(0, 0, 0)" : "rgb(0, 0, 255)");
      await page.close();
    }

    actual.viewports = results;
    assertNoPageErrors();
  },
});
