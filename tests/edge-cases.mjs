import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://localhost:5173/";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const config = JSON.parse(readFileSync("data/site.config.json", "utf8"));
const content = JSON.parse(readFileSync("data/content.json", "utf8"));
const errors = [];

async function scenario(name, callback, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 700 },
    reducedMotion: "reduce",
    ...options,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await callback(page);
  await context.close();
  console.log("PASS " + name);
}

try {
  await scenario(
    "Automatic chapter progress responds to scrolling",
    async (page) => {
      await page.goto(base + "#/collection/c-4/s-4-5");
      await page.locator("#reading-article").waitFor();
      await expect(page.locator("[data-reading-value]")).toHaveText("0%");
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(page.locator("[data-reading-value]")).toHaveText("100%");
    },
  );

  await scenario(
    "Keyboard tree navigation, tooltip, and print action",
    async (page) => {
      await page.goto(base + "#/");
      const tree = page.locator('.sidebar [data-action="tree"]').first();
      await tree.focus();
      await page.keyboard.press("ArrowLeft");
      await expect(tree).toHaveAttribute("aria-expanded", "false");
      await page.keyboard.press("ArrowRight");
      await expect(tree).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("ArrowRight");
      assert.ok(
        await page.evaluate(() =>
          document.activeElement.classList.contains("tree-section"),
        ),
      );
      await page.goto(base + "#/styleguide");
      await page
        .getByRole("button", { name: "Tooltip example", exact: true })
        .focus();
      await expect(page.getByRole("tooltip")).toBeVisible();
      await page.goto(base + "#/collection/c-1/s-1-1");
      await page.locator("#reading-article").waitFor();
      await page.evaluate(() => {
        window.print = () => {
          window.__printCalled = true;
        };
      });
      await page.locator('#page-view [data-action="print"]').click();
      assert.equal(await page.evaluate(() => window.__printCalled), true);
    },
  );

  await scenario("Every feature flag can be disabled", async (page) => {
    const custom = structuredClone(config);
    Object.keys(custom.features).forEach((key) => {
      custom.features[key] = false;
    });
    await page.route("**/data/site.config.json", (route) =>
      route.fulfill({ json: custom }),
    );
    await page.goto(base + "#/");
    await page.locator("#page-view").waitFor();
    assert.equal(
      await page
        .locator(".header-search, .resume-card, #home-entities")
        .count(),
      0,
    );
    await page.keyboard.press("Control+k");
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    await page.goto(base + "#/collection/c-1/s-1-1");
    await page.locator("#reading-article").waitFor();
    assert.equal(
      await page
        .locator('[data-action="print"], [data-reading-progress]')
        .count(),
      0,
    );
    await page.goto(base + "#/entities");
    await expect(page.locator("h1")).toHaveText("This page is a blank.");
  });

  await scenario(
    "Disabling search keeps entity tags useful as text",
    async (page) => {
      const custom = structuredClone(config);
      custom.features.search = false;
      await page.route("**/data/site.config.json", (route) =>
        route.fulfill({ json: custom }),
      );
      await page.goto(base + "#/");
      await page.locator(".entity-card").first().waitFor();
      assert.equal(await page.locator(".entity-card .tags a").count(), 0);
      assert.ok((await page.locator(".entity-card .tags span").count()) > 0);
    },
  );

  await scenario(
    "Empty datasets and empty styleguide previews are valid",
    async (page) => {
      await page.route("**/data/content.json", (route) =>
        route.fulfill({ json: { schema: 1, collections: [], entities: [] } }),
      );
      await page.goto(base + "#/");
      await page.locator("#page-view").waitFor();
      assert.equal(
        await page.locator(".collection-card, .entity-card").count(),
        0,
      );
      assert.ok((await page.locator(".empty-state").count()) > 0);
      await page.goto(base + "#/styleguide");
      await expect(page.locator("h1")).toHaveText("Styleguide");
    },
  );

  await scenario(
    "New brands, labels, themes, and card types come from JSON",
    async (page) => {
      const customConfig = structuredClone(config);
      customConfig.brand = {
        name: "Another Compendium",
        tagline: "Another placeholder",
        monogram: "A",
      };
      customConfig.labels.home = "Start";
      customConfig.theme.default = "light";
      customConfig.cardKinds.push({
        id: "type-d",
        label: "Type D",
        color: "#e2c393",
      });
      const customContent = structuredClone(content);
      customContent.entities[0].kind = "type-d";
      await page.route("**/data/site.config.json", (route) =>
        route.fulfill({ json: customConfig }),
      );
      await page.route("**/data/content.json", (route) =>
        route.fulfill({ json: customContent }),
      );
      await page.goto(base + "#/");
      await expect(page.locator("h1")).toHaveText("Another Compendium");
      await expect(page.locator("html")).toHaveClass("theme-light");
      await expect(page.locator(".main-nav .active")).toHaveText("Start");
      await page
        .locator('[data-action="home-kind"][data-kind="type-d"]')
        .click();
      await expect(page.locator("#home-entities .entity-card")).toHaveCount(1);
      await expect(page.locator("#home-entities .type-badge")).toHaveText(
        "Type D",
      );
    },
  );

  await scenario(
    "Loading skeleton appears while JSON is pending",
    async (page) => {
      await page.route("**/data/content.json", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 800));
        await route.fulfill({ json: content });
      });
      await page.goto(base);
      await page.locator(".skeleton-layout").waitFor();
      await page.locator(".collection-card").first().waitFor();
      assert.equal(await page.locator(".skeleton-layout").count(), 0);
    },
  );

  assert.deepEqual(errors, []);
  console.log("PASS No JavaScript errors in edge-case scenarios");
} finally {
  await browser.close();
}
