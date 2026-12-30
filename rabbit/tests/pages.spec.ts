import { expect, test } from "@playwright/test";

test("the published preview loads every configured sprite", async ({ page }) => {
  await page.goto("/rabbit/preview.html");
  const grid = page.locator("#grid");
  await expect(grid).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await expect(grid.locator(".missing")).toHaveText([]);
  await expect(grid.locator(".card").first()).toBeAttached();
});

test("the home frame and full-screen lion start and load music on input", async ({ page }) => {
  await page.goto("/");
  const forest = page.frameLocator("#backdrop");
  await expect(forest.locator("#screen-actor")).toHaveText(/\S/);
  await page.goto("/rabbit/?character=lion");
  await expect(page.locator("#screen-actor")).toHaveText(/\S/);
  const music = page.waitForResponse(response => response.url().endsWith(".mp3"));
  await page.keyboard.press("ArrowRight");
  expect((await music).ok()).toBe(true);
});

test("every sitemap address is staged and returns 200", async ({ page, request }) => {
  const sitemap = await request.get("/sitemap.xml", { maxRedirects: 0 });
  expect(sitemap.status()).toBe(200);
  const addresses = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Invalid sitemap XML");
    return Array.from(doc.querySelectorAll("url > loc"), loc => loc.textContent.trim());
  }, await sitemap.text());
  expect(addresses.length).toBeGreaterThan(0);
  for (const address of addresses) {
    const target = new URL(address);
    const local = new URL(sitemap.url());
    local.pathname = target.pathname;
    local.search = target.search;
    const response = await request.get(local.href, { maxRedirects: 0 });
    expect(response.status(), address).toBe(200);
    if (local.pathname.endsWith("/")) {
      const index = await request.get(new URL("index.html", local).href, { maxRedirects: 0 });
      expect(index.status(), address).toBe(200);
    }
  }
});
