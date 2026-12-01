import assert from "node:assert/strict";
import { runCourseCheck } from "./helpers.mjs";

const id = "R56-T045";

await runCourseCheck({
  id,
  input: {
    page: "learn/writing-modes/float.html",
    viewport: "1280x800",
    imageFixture: "learn/writing-modes/big-star.png",
    contexts: 2,
  },
  baseline: {
    viewport: [1280, 800],
    localImage: { source: "big-star.png", naturalWidth: 60 },
    externalRequests: 0,
    dynamicClockOrRandomness: "none on this static page",
  },
  expected: {
    sameRenderedDomAndLayoutAcrossFreshContexts: true,
    localImageLoads: true,
    externalRequests: 0,
    resetRestoresOriginalDemo: true,
  },
  run: async ({ origin, createContext, createPage, actual, assertNoPageErrors }) => {
    const summaries = [];
    const requests = [];

    for (let index = 0; index < 2; index += 1) {
      const context = await createContext({
        locale: "en-US",
        reducedMotion: "reduce",
        viewport: { width: 1280, height: 800 },
      });
      const page = await createPage(context);
      page.on("request", (request) => requests.push(request.url()));
      await page.goto(`${origin}/learn/writing-modes/float.html`, { waitUntil: "networkidle" });

      const summary = await page.evaluate(() => {
        const box = document.querySelector(".box");
        const image = box.querySelector("img");
        const rect = box.getBoundingClientRect();
        return {
          content: box.innerText.trim(),
          image: {
            alt: image.alt,
            complete: image.complete,
            naturalWidth: image.naturalWidth,
            src: image.getAttribute("src"),
          },
          layout: {
            height: rect.height,
            width: rect.width,
            x: rect.x,
            y: rect.y,
            writingMode: getComputedStyle(box).writingMode,
          },
          viewport: [innerWidth, innerHeight],
        };
      });
      summaries.push(summary);

      assert.deepEqual(summary.viewport, [1280, 800]);
      assert.equal(summary.image.complete, true);
      assert.ok(summary.image.naturalWidth > 0);
      assert.equal(summary.image.src, "big-star.png");
      assert.match(summary.content, /This box uses logical properties/);

      if (index === 0) {
        await page.locator(".playable-css").fill(
          ".box { inline-size: 400px; writing-mode: horizontal-tb; }\nimg { float: inline-start; }",
        );
        actual.editedInlineSize = await page.locator(".box").evaluate((box) =>
          getComputedStyle(box).inlineSize,
        );
        assert.equal(actual.editedInlineSize, "400px");
        await page.locator("#reset").click();
        actual.resetEditorContainsDefault = (await page.locator(".playable-css").inputValue()).includes(
          "inline-size: 200px",
        );
        assert.equal(actual.resetEditorContainsDefault, true);
      }
      await page.close();
    }

    actual.contextSummaries = summaries;
    actual.externalRequests = requests.filter((url) => !url.startsWith(origin));
    assert.deepEqual(summaries[0], summaries[1]);
    assert.deepEqual(actual.externalRequests, []);
    assertNoPageErrors();
  },
});
