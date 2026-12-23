import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const base = process.env.TEST_URL || "http://localhost:5173/";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1050 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
const errors = [];
const observe = (tab) => {
  tab.on("pageerror", (error) => errors.push(error.message));
  tab.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
};
observe(page);
mkdirSync("artifacts", { recursive: true });
const visit = async (hash) => {
  await page.goto(base + hash);
  await page.waitForFunction(
    (value) => document.querySelector("#page-view")?.dataset.route === value,
    hash,
  );
};
const check = async (name, fn) => {
  await fn();
  console.log("PASS " + name);
};

try {
  await check("Home, data counts, and desktop layout", async () => {
    await visit("#/");
    assert.equal(
      await page.locator(".collection-grid .collection-card").count(),
      4,
    );
    assert.equal(await page.locator("#home-entities .entity-card").count(), 6);
    assert.equal(await page.locator("h1").textContent(), "Compendium");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.screenshot({
      path: "artifacts/home-desktop.png",
      fullPage: true,
    });
  });

  await check(
    "Collection and section routes with native back and forward",
    async () => {
      await page.locator(".collection-card").first().click();
      await page.waitForURL("**/#/collection/c-1");
      assert.equal(await page.locator(".section-list-item").count(), 4);
      await page.locator(".section-list-item").nth(1).click();
      await page.waitForURL("**/#/collection/c-1/s-1-2");
      await expect(page.locator("h1")).toHaveText("Section Two");
      await page.goBack();
      await page.waitForURL("**/#/collection/c-1");
      await expect(page.locator("#page-view")).toHaveAttribute(
        "data-route",
        "#/collection/c-1",
      );
      await page.goBack();
      await page.waitForURL("**/#/");
      await expect(page.locator("#page-view")).toHaveAttribute(
        "data-route",
        "#/",
      );
      await page.goForward();
      await page.waitForURL("**/#/collection/c-1");
      await expect(page.locator("#page-view")).toHaveAttribute(
        "data-route",
        "#/collection/c-1",
      );
    },
  );

  await check(
    "Search, grouped results, highlighting, focus trap, and empty state",
    async () => {
      await page.keyboard.press("Control+k");
      await page.locator("#modal-search").fill("Collection");
      assert.equal(await page.locator(".search-group-title").count(), 3);
      assert.ok((await page.locator(".search-result mark").count()) > 0);
      await page.keyboard.press("Shift+Tab");
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        "all-search-results",
      );
      await page.keyboard.press("Tab");
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        "modal-search",
      );
      await page.locator("#modal-search").fill("no-such-record-zz");
      assert.equal(
        await page.locator(".search-dialog .empty-state h3").textContent(),
        "No matches found",
      );
      await page.locator("#modal-search").fill("placeholder");
      assert.ok((await page.locator(".search-result").count()) >= 16);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await page.locator("#reading-article").waitFor();
      assert.equal(await page.locator('[role="dialog"]').count(), 0);
    },
  );

  await check(
    "Bookmarks, reading progress, and resume survive reload",
    async () => {
      await visit("#/collection/c-1/s-1-2");
      await page
        .locator('[data-action="bookmark"][data-type="section"]')
        .click();
      await page.reload();
      await page.locator("#reading-article").waitFor();
      assert.equal(
        await page
          .locator('[data-action="bookmark"][data-type="section"]')
          .getAttribute("aria-pressed"),
        "true",
      );
      await page.locator('[data-action="complete"]').click();
      assert.equal(
        await page.locator("[data-reading-value]").textContent(),
        "100%",
      );
      await visit("#/");
      assert.ok(
        (await page.locator(".resume-card").textContent()).includes(
          "Section Two",
        ),
      );
      assert.ok(
        (await page.locator(".resume-card").textContent()).includes(
          "100% complete",
        ),
      );
      await page.locator('.main-nav [data-action="saved"]').click();
      assert.ok(
        (await page.locator(".search-dialog").textContent()).includes(
          "Section Two",
        ),
      );
      await page.keyboard.press("Escape");
    },
  );

  await check("Theme and expanded tree persist", async () => {
    await page.locator('.topbar [data-action="theme"]').click();
    await page.reload();
    await page.locator("#page-view").waitFor();
    assert.ok(
      (await page.locator("html").getAttribute("class")).includes(
        "theme-light",
      ),
    );
    await page.screenshot({ path: "artifacts/home-light.png", fullPage: true });
    await page.locator('.topbar [data-action="theme"]').click();
    const toggle = page.locator('.sidebar [data-action="tree"][data-id="c-1"]');
    if ((await toggle.getAttribute("aria-expanded")) === "true")
      await toggle.click();
    await page.reload();
    await page.locator("#page-view").waitFor();
    assert.equal(
      await page
        .locator('.sidebar [data-action="tree"][data-id="c-1"]')
        .getAttribute("aria-expanded"),
      "false",
    );
    await page.locator('.sidebar [data-action="tree"][data-id="c-1"]').click();
  });

  await check(
    "Home filters, entity filters, pagination, and entity detail",
    async () => {
      await page
        .locator('[data-action="home-kind"][data-kind="type-a"]')
        .click();
      assert.equal(
        await page.locator("#home-entities .entity-card").count(),
        3,
      );
      await visit("#/entities?kind=type-b");
      assert.equal(await page.locator(".entity-card").count(), 3);
      assert.equal(
        await page.locator(".entity-card .type-badge").first().textContent(),
        "Type B",
      );
      await visit("#/entities");
      assert.equal(await page.locator(".entity-card").count(), 6);
      await page.locator('.pagination [aria-label="Next page"]').click();
      await page.waitForURL("**/entities?page=2");
      await expect(page.locator(".entity-card")).toHaveCount(3);
      await page.locator(".entity-title").first().click();
      await page.waitForURL("**/entity/e-7");
      await expect(page.locator("h1")).toHaveText("Entity Seven");
    },
  );

  await check(
    "Styleguide exposes all required components and actions",
    async () => {
      await visit("#/styleguide");
      for (const selector of [
        ".button.primary",
        ".button.secondary",
        ".button.ghost",
        ".icon-button",
        ".input-field",
        ".chip",
        ".type-badge",
        ".collection-card",
        ".entity-card",
        ".tree",
        ".breadcrumbs",
        ".pagination",
        "[data-tooltip]",
        ".skeleton",
        ".empty-state",
        ".toast-demo",
        ".progress-track",
        ".theme-switch",
      ]) {
        assert.ok(
          (await page.locator("#page-view " + selector).count()) > 0,
          selector,
        );
      }
      await page.getByRole("button", { name: "Show a toast" }).click();
      assert.ok((await page.locator("#toast-region .toast").count()) > 0);
      await page.getByRole("button", { name: "Open search modal" }).click();
      assert.equal(await page.locator('[role="dialog"]').count(), 1);
      await page.keyboard.press("Escape");
      await page.screenshot({
        path: "artifacts/styleguide.png",
        fullPage: true,
      });
    },
  );

  await check("Live search page and 404 handling", async () => {
    await visit("#/search?q=placeholder");
    assert.ok((await page.locator(".search-result").count()) > 0);
    await page.locator("[data-page-query]").fill("Entity Nine");
    assert.ok(page.url().includes("q=Entity%20Nine"));
    assert.ok((await page.locator(".search-result").count()) >= 1);
    await visit("#/missing-route");
    assert.equal(
      await page.locator("h1").textContent(),
      "This page is a blank.",
    );
    await visit("#/collection/not-a-collection");
    assert.equal(
      await page.locator("h1").textContent(),
      "This page is a blank.",
    );
  });

  await check(
    "390px responsive layout, navigation drawer, and mobile search",
    async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await visit("#/");
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
      await page.screenshot({
        path: "artifacts/home-mobile.png",
        fullPage: true,
      });
      await page.locator('[data-action="menu"]').click();
      await expect(page.locator(".sidebar")).toHaveClass(/is-open/);
      await expect
        .poll(() =>
          page
            .locator(".sidebar")
            .evaluate((node) => node.getBoundingClientRect().left),
        )
        .toBe(0);
      await page.locator('.sidebar a[href="#/collection/c-2"]').click();
      await page.waitForURL("**/#/collection/c-2");
      await expect
        .poll(() =>
          page
            .locator(".sidebar")
            .evaluate((node) => node.getBoundingClientRect().right <= 0),
        )
        .toBe(true);
      await page.locator('[data-action="search"]').click();
      await page.locator("#modal-search").fill("placeholder");
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      await page.screenshot({ path: "artifacts/search-mobile.png" });
      await page.keyboard.press("Escape");
      await visit("#/styleguide");
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    },
  );

  await check(
    "Source and production index.html work directly over file://",
    async () => {
      for (const file of ["index.html", "dist/index.html"]) {
        const local = await browser.newPage({
          viewport: { width: 1440, height: 900 },
        });
        observe(local);
        await local.goto(pathToFileURL(resolve(file)).href);
        await local.locator(".collection-card").first().waitFor();
        assert.equal(
          await local.locator(".collection-grid .collection-card").count(),
          4,
        );
        await local.locator(".resume-card a").click();
        await local.locator("#reading-article").waitFor();
        await local.keyboard.press("/");
        await local.locator("#modal-search").fill("placeholder");
        assert.ok((await local.locator(".search-result").count()) > 0);
        await local.close();
      }
    },
  );

  await check("Invalid JSON displays a useful validation state", async () => {
    const invalid = await context.newPage();
    observe(invalid);
    await invalid.route("**/data/content.json", (route) =>
      route.fulfill({ json: { schema: 99, collections: [], entities: [] } }),
    );
    await invalid.goto(base);
    await invalid
      .getByText("We could not open this compendium", { exact: true })
      .waitFor();
    assert.ok(
      (await invalid.locator(".empty-state p").textContent()).includes(
        "Unsupported content schema",
      ),
    );
    await invalid.close();
  });

  await check(
    "Replacing content JSON changes the interface without code edits",
    async () => {
      const custom = await context.newPage();
      observe(custom);
      const content = {
        schema: 1,
        collections: [
          {
            id: "custom",
            ordinal: "V",
            title: "A different collection",
            summary: "A different placeholder.",
            sections: [
              {
                id: "custom-section",
                title: "A different section",
                html: '<p>Unique searchable placeholder.</p><script>throw new Error("Unsafe HTML")</script>',
                media: [],
              },
            ],
            media: [],
          },
        ],
        entities: [],
      };
      await custom.route("**/data/content.json", (route) =>
        route.fulfill({ json: content }),
      );
      await custom.goto(base);
      await custom.locator(".collection-card").waitFor();
      assert.equal(
        await custom.locator(".collection-card h3").textContent(),
        "A different collection",
      );
      await custom.locator(".resume-card a").click();
      await custom.locator("#reading-article").waitFor();
      assert.equal(await custom.locator("#reading-article script").count(), 0);
      assert.equal(
        await custom.locator("h1").textContent(),
        "A different section",
      );
      await custom.close();
    },
  );

  assert.deepEqual(errors, [], "Browser console errors: " + errors.join("\n"));
  console.log("PASS No browser console errors across all scenarios");
} finally {
  await browser.close();
}
