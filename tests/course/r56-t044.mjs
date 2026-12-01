import assert from "node:assert/strict";
import { runCourseCheck } from "./helpers.mjs";

const id = "R56-T044";

await runCourseCheck({
  id,
  input: {
    page: "multicol/basics/column-count.html",
    actions: ["change CSS", "change CSS again", "Reset"],
  },
  baseline: {
    initialization: "one inline script setup on page load",
    perInputSectionReplacements: 1,
    generatedContainerCountAfterRepeatedInput: 1,
    defaultColumns: "3",
  },
  expected: {
    sectionReplacementsPerInput: 1,
    generatedContainerCount: 1,
    resetRestoresDefaultColumns: true,
    duplicateEventEffects: false,
  },
  run: async ({ origin, createContext, createPage, actual, assertNoPageErrors }) => {
    const context = await createContext({ viewport: { width: 1280, height: 800 } });
    const page = await createPage(context);
    await page.goto(`${origin}/multicol/basics/column-count.html`);

    await page.evaluate(() => {
      const section = document.querySelector("section");
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
      window.sectionWrites = 0;
      Object.defineProperty(section, "innerHTML", {
        configurable: true,
        get() {
          return descriptor.get.call(this);
        },
        set(value) {
          window.sectionWrites += 1;
          descriptor.set.call(this, value);
        },
      });
    });

    const cssEditor = page.locator(".playable-css");
    await cssEditor.fill(".container { column-count: 2; }");
    actual.afterFirstInput = await page.evaluate(() => window.sectionWrites);
    assert.equal(actual.afterFirstInput, 1);
    assert.equal(
      await page.locator("section .container").evaluate((container) =>
        getComputedStyle(container).columnCount,
      ),
      "2",
    );

    await cssEditor.fill(".container { column-count: 4; }");
    actual.afterSecondInput = await page.evaluate(() => window.sectionWrites);
    actual.containerCountAfterRepeatedInput = await page.locator("section .container").count();
    assert.equal(actual.afterSecondInput, 2);
    assert.equal(actual.containerCountAfterRepeatedInput, 1);

    await page.locator("#reset").click();
    actual.afterReset = {
      sectionWrites: await page.evaluate(() => window.sectionWrites),
      defaultColumnCount: await page.locator("section .container").evaluate((container) =>
        getComputedStyle(container).columnCount,
      ),
      restoredEditor: (await cssEditor.inputValue()).includes("column-count: 3"),
    };
    assert.equal(actual.afterReset.sectionWrites, 3);
    assert.equal(actual.afterReset.defaultColumnCount, "3");
    assert.equal(actual.afterReset.restoredEditor, true);
    assertNoPageErrors();
  },
});
