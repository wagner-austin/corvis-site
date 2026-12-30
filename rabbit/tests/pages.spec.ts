import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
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

test("the README example loads the complete theme across origins", async ({ page, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const example = readme.match(/```html\n([\s\S]*?)\n```/u)?.[1];
  if (!example || !baseURL) throw new Error("Missing theme example or site URL");
  const reader = new URL("/robots.txt", baseURL);
  reader.hostname = "localhost";
  expect(reader.origin).not.toBe(new URL(baseURL).origin);
  await page.goto(reader.href);
  const styles: string[] = [];
  page.on("request", request => styles.push(request.url()));
  await page.setContent(example.replaceAll("https://austinwagner.org", baseURL));
  await expect(page.locator("link[rel=stylesheet]")).toHaveCount(1);
  for (const file of ["site", "tokens", "home", "article"]) {
    const path = "/assets/" + file + ".css";
    const bytes = readFileSync(new URL("../../_site" + path, import.meta.url));
    const version = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
    const href = path + "?v=" + version;
    expect(styles).toContain(baseURL + href);
    if (file !== "site") continue;
    const root = new URL("../../_site/", import.meta.url);
    for (const name of globSync("**/*.html", { cwd: root })) {
      const html = readFileSync(new URL(name, root), "utf8");
      const links = await page.evaluate(source => {
        const doc = new DOMParser().parseFromString(source, "text/html");
        return Array.from(doc.querySelectorAll('link[href*="site.css"]'), link => link.getAttribute("href"));
      }, html);
      for (const link of links) expect(link, name).toBe(href);
    }
  }
  await expect(page.locator(".hero-bird")).toHaveJSProperty("complete", true);
  expect(await page.locator(".hero-bird").evaluate(el => el instanceof HTMLImageElement && el.naturalWidth > 0)).toBe(true);
  await expect(page.locator(".page")).toHaveCSS("background-image", /linear-gradient.*79%/);
  await expect(page.locator(".tabs")).toHaveCSS("display", "flex");
  await expect(page.locator(".tab")).toHaveCSS("background-color", "rgb(0, 100, 164)");
  await expect(page.locator(".chip")).toHaveCSS("color", "rgb(0, 61, 102)");
  const panel = page.locator(".panel");
  await expect(panel).toHaveCSS("background-image", /linear-gradient/);
  const gradient = await page.locator(".page").evaluate(el => getComputedStyle(el).backgroundImage);
  await page.locator("html").evaluate(el => el.setAttribute("data-theme", "inverted"));
  await expect(page.locator(".page")).toHaveCSS("background-image", gradient.replace("linear-gradient(", "linear-gradient(to top, "));
  await expect(page.locator(".hero-bird")).toHaveCSS("filter", "invert(1)");
  await expect(page.locator(".header h1")).toHaveCSS("color", "rgb(243, 244, 246)");
  await expect(page.locator(".tab")).toHaveCSS("background-color", "rgb(243, 244, 246)");
  await expect(page.locator(".tab")).toHaveCSS("color", "rgb(10, 10, 10)");
  await expect(page.locator(".chip")).toHaveCSS("background-color", "rgba(10, 10, 10, 0.8)");
  await expect(panel).toHaveCSS("background-image", /to top, rgba\(10, 10, 10,/);
  await expect(panel).toHaveCSS("color", "rgb(243, 244, 246)");
  await testInfo.attach("inverted", { body: await page.screenshot(), contentType: "image/png" });
});
