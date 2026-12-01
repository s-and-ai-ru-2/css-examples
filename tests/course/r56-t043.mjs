import assert from "node:assert/strict";
import { runCourseCheck } from "./helpers.mjs";

const id = "R56-T043";
const fallbackColor = "rgb(238, 246, 255)";

await runCourseCheck({
  id,
  input: {
    page: "learn/backgrounds-borders/size.html",
    failedAsset: "balloons.jpg",
    recoveryAsset: "star.png",
    fallbackColor,
  },
  baseline: {
    backgroundColorWhenAssetLoads: "rgba(0, 0, 0, 0)",
    backgroundImage: "balloons.jpg",
    missingAssetFallback: "none; background-color is transparent",
  },
  expected: {
    failedBackgroundAssetFallsBackToSolidColor: true,
    pageErrorCount: 0,
    validBackgroundAssetRecovers: true,
  },
  run: async ({ origin, createContext, createPage, actual, assertNoPageErrors }) => {
    const context = await createContext({ viewport: { width: 1280, height: 800 } });
    const page = await createPage(context);
    let failedRequest;
    let failureTimer;
    const failureObserved = new Promise((resolve, reject) => {
      failureTimer = setTimeout(
        () => reject(new Error("Timed out waiting for the balloons.jpg failure fixture")),
        5000,
      );
      failureTimer.unref();
      page.on("requestfailed", (request) => {
        if (request.url().endsWith("/balloons.jpg")) {
          failedRequest = request.failure()?.errorText;
          clearTimeout(failureTimer);
          resolve();
        }
      });
    });
    await page.route("**/balloons.jpg", (route) => route.abort());
    await page.goto(`${origin}/learn/backgrounds-borders/size.html`);
    await failureObserved;

    const box = page.locator(".box");
    actual.failureFixture = {
      failedRequest: failedRequest ?? null,
      backgroundColor: await box.evaluate((element) => getComputedStyle(element).backgroundColor),
      backgroundImage: await box.evaluate((element) => getComputedStyle(element).backgroundImage),
    };
    assert.ok(actual.failureFixture.failedRequest);
    assert.equal(actual.failureFixture.backgroundColor, fallbackColor);
    assert.match(actual.failureFixture.backgroundImage, /balloons\.jpg/);

    const restoredAsset = page.waitForResponse((response) =>
      response.url().endsWith("/star.png"),
    );
    await page.locator(".playable-css").fill(`.box {\n  background-color: #eef6ff;\n  background-image: url(star.png);\n  background-repeat: no-repeat;\n  background-size: 20px 20px;\n}`);
    const response = await restoredAsset;
    await response.finished();
    actual.recoveredAsset = {
      status: response.status(),
      backgroundColor: await box.evaluate((element) => getComputedStyle(element).backgroundColor),
      backgroundImage: await box.evaluate((element) => getComputedStyle(element).backgroundImage),
    };
    assert.equal(response.ok(), true);
    assert.equal(actual.recoveredAsset.backgroundColor, fallbackColor);
    assert.match(actual.recoveredAsset.backgroundImage, /star\.png/);
    assertNoPageErrors();
    clearTimeout(failureTimer);
  },
});
