import assert from "node:assert/strict";
import { runCourseCheck } from "./helpers.mjs";

const id = "R56-T041";

await runCourseCheck({
  id,
  input: {
    page: "shapes/overview/box.html",
    sequence: ["CSS editor", "HTML editor", "Reset"],
    keyboardActivation: "Enter",
  },
  baseline: {
    focusOrder: [".playable-css", "#code", "#reset"],
    editorAccessibleNames: null,
    focusOutline: "browser default auto outline, 1px on each control",
    positiveTabindexCount: 0,
  },
  expected: {
    focusOrder: ["CSS editor", "HTML editor", "Reset"],
    focusVisible: true,
    positiveTabindexCount: 0,
    keyboardResetRestoresDefaultShape: true,
  },
  run: async ({ origin, createContext, createPage, actual, assertNoPageErrors }) => {
    const context = await createContext({ viewport: { width: 1280, height: 800 } });
    const page = await createPage(context);
    await page.goto(`${origin}/shapes/overview/box.html`);

    const focused = [];
    for (let index = 0; index < 3; index += 1) {
      await page.keyboard.press("Tab");
      focused.push(
        await page.evaluate(() => ({
          name: document.activeElement.getAttribute("aria-label") ?? document.activeElement.value,
          outlineStyle: getComputedStyle(document.activeElement).outlineStyle,
          outlineWidth: getComputedStyle(document.activeElement).outlineWidth,
          tag: document.activeElement.tagName,
        })),
      );
    }

    actual.focusOrder = focused.map(({ name }) => name);
    actual.focusRings = focused.map(({ outlineStyle, outlineWidth }) => ({
      outlineStyle,
      outlineWidth,
    }));
    actual.positiveTabindexCount = await page.locator("[tabindex]").evaluateAll((items) =>
      items.filter((item) => item.tabIndex > 0).length,
    );

    assert.deepEqual(actual.focusOrder, ["CSS editor", "HTML editor", "Reset"]);
    assert.equal(actual.positiveTabindexCount, 0);
    assert.ok(
      focused.every(({ outlineStyle, outlineWidth }) =>
        outlineStyle !== "none" && Number.parseFloat(outlineWidth) > 0,
      ),
      "each keyboard-focused control should show a focus indicator",
    );

    const cssEditor = page.getByRole("textbox", { name: "CSS editor" });
    await cssEditor.fill(".shape { background-color: rgb(255, 165, 0); }");
    actual.editedShapeColor = await page.locator(".shape").evaluate((shape) =>
      getComputedStyle(shape).backgroundColor,
    );
    assert.equal(actual.editedShapeColor, "rgb(255, 165, 0)");

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    actual.resetFocused = await page.evaluate(
      () => document.activeElement.id === "reset" && document.activeElement.value === "Reset",
    );
    assert.equal(actual.resetFocused, true);
    await page.keyboard.press("Enter");

    actual.restored = {
      cssContainsDefault: (await cssEditor.inputValue()).includes("background-color: rebeccapurple"),
      shapeColor: await page.locator(".shape").evaluate((shape) =>
        getComputedStyle(shape).backgroundColor,
      ),
    };
    assert.equal(actual.restored.cssContainsDefault, true);
    assert.equal(actual.restored.shapeColor, "rgb(102, 51, 153)");
    assertNoPageErrors();
  },
});
