import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://localhost:5173/";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
const scenarios = [
  ["Home / dark", "#/", false],
  ["Home / light", "#/", true],
  ["Collection / dark", "#/collection/c-1", false],
  ["Reader / light", "#/collection/c-1/s-1-1", true],
  ["Entities / dark", "#/entities", false],
  ["Entity / light", "#/entity/e-1", true],
  ["Styleguide / dark", "#/styleguide", false],
  ["Styleguide / light", "#/styleguide", true],
  ["Search results / dark", "#/search?q=placeholder", false],
  ["Search results / light", "#/search?q=placeholder", true],
  ["Search modal / dark", "#/", false, "search"],
  ["Search modal / light", "#/", true, "search"],
  ["Empty search modal", "#/", false, "empty-search"],
  ["Initial search modal", "#/", false, "initial-search"],
  ["Saved items modal", "#/", false, "saved"],
  ["Mobile home", "#/", false, "mobile"],
  ["Mobile navigation", "#/", false, "mobile-menu"],
];
let failures = 0;
try {
  for (const [name, hash, light, action] of scenarios) {
    await page.keyboard.press("Escape");
    await page.setViewportSize({
      width: action?.startsWith("mobile") ? 390 : 1440,
      height: 1000,
    });
    await page.goto(base + hash);
    await page.waitForFunction(
      (value) => document.querySelector("#page-view")?.dataset.route === value,
      hash,
    );
    if (
      (await page
        .locator("html")
        .evaluate((node) => node.classList.contains("theme-light"))) !== light
    )
      await page.locator('.topbar [data-action="theme"]').click();
    if (action?.includes("search")) {
      await page.keyboard.press("Control+k");
      if (action !== "initial-search")
        await page
          .locator("#modal-search")
          .fill(
            action === "empty-search"
              ? "a-unique-no-result-query"
              : "placeholder",
          );
    }
    if (action === "saved")
      await page.locator('.topbar [data-action="saved"]').click();
    if (action === "mobile-menu")
      await page.locator('[data-action="menu"]').click();
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    if (report.violations.length) {
      failures++;
      console.log(
        "FAIL " +
          name +
          ": " +
          JSON.stringify(
            report.violations.map((violation) => ({
              id: violation.id,
              impact: violation.impact,
              nodes: violation.nodes.map((node) => ({
                target: node.target,
                summary: node.failureSummary,
              })),
            })),
          ),
      );
    } else console.log("PASS " + name);
  }
  assert.equal(failures, 0, failures + " accessibility scenarios failed");
} finally {
  await browser.close();
}
