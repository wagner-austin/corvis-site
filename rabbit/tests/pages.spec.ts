import { createHash } from "node:crypto";
import { existsSync, globSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SITE_ROOT = new URL("../../_site/", import.meta.url);
const FLEET_ORIGIN = "https://tankpit.austinwagner.org";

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

test("rabbit bootstraps its hashed bundle through the manifest", async ({ page }) => {
  const html = readFileSync(new URL("rabbit/index.html", SITE_ROOT), "utf8");
  expect(html).not.toMatch(/src="\.\/(?:bundle\/app\.[a-f0-9]+\.js|dist\/[^"]+)"/);
  expect(html).toContain("bundle/manifest.json");

  const manifestUrl = new URL("rabbit/bundle/manifest.json", SITE_ROOT);
  expect(existsSync(manifestUrl)).toBe(true);
  const manifest: unknown = JSON.parse(readFileSync(manifestUrl, "utf8"));
  if (typeof manifest !== "object" || manifest === null || !("entry" in manifest) || typeof manifest.entry !== "string") {
    throw new Error("rabbit/bundle/manifest.json must be an object with a string entry");
  }
  expect(manifest.entry).toMatch(/^app\.[a-f0-9]+\.js$/);
  expect(existsSync(new URL(`rabbit/bundle/${manifest.entry}`, SITE_ROOT))).toBe(true);

  const responses: Array<{ url: string; status: number }> = [];
  page.on("response", response => responses.push({ url: response.url(), status: response.status() }));
  await page.goto("/rabbit/");
  await expect(page.locator("#screen-actor")).toHaveText(/\S/);

  expect(responses.some(r => r.url.includes("/rabbit/bundle/manifest.json?v=") && r.status === 200)).toBe(true);
  expect(responses.some(r => r.url.endsWith(`/rabbit/bundle/${manifest.entry}`) && r.status === 200)).toBe(true);
  expect(responses.some(r => r.url.includes("/rabbit/dist/io/"))).toBe(false);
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
    for (const name of globSync("**/*.html", { cwd: SITE_ROOT })) {
      const html = readFileSync(new URL(name, SITE_ROOT), "utf8");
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

test("the homepage preserves its desktop composition across viewport widths", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", "width=1200");
    const tool = page.locator(".block > a.panel");
    await expect(tool.locator("h3")).toHaveText(["Council Alerts"]);
    await expect(tool).toHaveAttribute("href", "https://councilalerts.org/");
    await expect(page.locator("details")).toHaveCount(5);
    await expect(page.locator("details[open]")).toHaveCount(0);
    await expect(page.locator("details a")).toHaveCount(14);
    for (const summary of await page.locator("details > summary").all()) {
      await summary.focus();
      await page.keyboard.press("Enter");
    }
    await expect(page.locator("details[open]")).toHaveCount(5);

    const canvasWidth = Math.max(width, 1200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(canvasWidth);
    const gradient = await page.locator(".page").evaluate(el => getComputedStyle(el).backgroundImage);
    expect(gradient.startsWith("linear-gradient(")).toBe(true);
    expect(gradient).toContain("rgb(10, 10, 10) 79%");

    for (const panel of await page.locator(".work .panel, .block > a.panel").all()) {
      const bounds = await panel.boundingBox();
      expect(bounds).not.toBeNull();
      if (!bounds) continue;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(canvasWidth);
      expect(await panel.evaluate(el => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
      expect((await panel.evaluate(el => getComputedStyle(el).backgroundImage)).startsWith("linear-gradient(")).toBe(true);
      for (const paragraph of await panel.locator("p").all()) {
        expect(await paragraph.evaluate(el => getComputedStyle(el).fontSize)).toBe("18px");
      }
    }

    const upper = await page.locator(".upper").boundingBox();
    const band = await page.locator("#forest-band").boundingBox();
    const forest = await page.locator("#backdrop").boundingBox();
    expect(upper).not.toBeNull();
    expect(band).not.toBeNull();
    expect(forest).not.toBeNull();
    if (upper && band && forest) {
      expect(band.height).toBe(458);
      expect(Math.abs(band.y - (upper.y + upper.height - 40))).toBeLessThanOrEqual(0.01);
      expect(forest.height).toBe(1360);
      expect(Math.abs(forest.y + forest.height - (band.y + band.height))).toBeLessThanOrEqual(0.01);
      expect(Math.abs(forest.y - (upper.y + upper.height - 942))).toBeLessThanOrEqual(0.01);
    }

    const mask = await page.locator("#backdrop").evaluate(el => getComputedStyle(el).maskImage);
    expect(mask.startsWith("linear-gradient(")).toBe(true);
    expect(mask).toContain("rgba(0, 0, 0, 0.12) 40%");

    for (const summary of await page.locator("details.workcat > summary").all()) {
      expect(await summary.evaluate(el => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
      expect((await summary.evaluate(el => getComputedStyle(el).backgroundImage)).startsWith("linear-gradient(")).toBe(true);
    }

    const card = await tool.boundingBox();
    const lead = await page.locator(".worklead-panel").boundingBox();
    expect(card).not.toBeNull();
    expect(lead).not.toBeNull();
    if (card && lead) {
      expect(card.x).toBe(lead.x);
      expect(card.width).toBe(lead.width);
    }
  }
});

test("the homepage is promoted to the site root and articles link home", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  const root = page.url();
  await page.goto("/preview/");
  await page.waitForURL(root);
  await expect(page.locator("h1")).toHaveText("Austin Wagner");
  await expect(page.locator("details a").first()).toHaveAttribute("href", "/preview/measuring-what-a-corpus-installs/");
  await page.goto("/preview/measuring-what-a-corpus-installs/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('a[href="/preview/"]')).toHaveCount(0);
  await expect(page.locator('a[href="/"]')).toHaveCount(3);
});

test("the TankPit page explains the game, the bot and the practice room", async ({ page }) => {
  await page.route(`${FLEET_ORIGIN}/**`, route => route.abort());
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tankpit/");
    const start = await page.locator("#start").boundingBox();
    expect(start).not.toBeNull();
    if (start) expect(start.y + start.height).toBeLessThan(600);

    const architecture = page.locator("#architecture");
    expect(await architecture.getAttribute("open")).toBeNull();
    await expect(architecture.locator(".modes")).toBeHidden();
    await architecture.locator("summary").click();
    await expect(architecture.locator(".modes")).toBeVisible();
    await expect(architecture.locator("h2")).toHaveText(["Collect supplies", "Hunt an opponent"]);
    await expect(architecture).toContainText("hierarchical finite-state machine");

    const about = page.locator("#about");
    expect(await about.getAttribute("open")).toBeNull();
    await about.locator("summary").click();
    await expect(about).toContainText("multiplayer tank game");
    await expect(about).toContainText("reads the game's messages and sends its own commands");
    await expect(about).toContainText("practice room");
    await expect(page.locator(".session-note")).toContainText("Sound starts off");
    await expect(page.locator("#state")).toContainText("offline");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("the TankPit page shows live status in the video without a second caption panel", async ({ page }) => {
  await page.route(`${FLEET_ORIGIN}/**`, route => route.abort());
  await page.route(`${FLEET_ORIGIN}/demo/fleet`, route =>
    route.fulfill({
      json: {
        running: 1,
        capacity: 5,
        draining: false,
        bots: [{ slot: "demo-1", alive: true, uptime_seconds: 12 }],
      },
    }),
  );
  await page.goto("/tankpit/");
  await expect(page.locator("#views video")).toHaveAttribute("aria-label", "Live view of demo-1");
  await expect(page.locator("#views .sound")).toHaveText("Sound off");
  await expect(page.locator("#views .say")).toHaveCount(0);
  await expect(page.locator("#views .cap b")).toHaveText("demo-1");
  await expect(page.locator(".watch-hint")).toHaveText(
    "Each view follows one bot. “Next” in its in-game status panel previews its planned move and why, before the action appears.",
  );
});

const LEGACY_EM_DASH_PAGES = new Set([
  "presentation/index.html",
  "presentation/notes.html",
  "rabbit/preview.html",
  "sculc2026/index.html",
  "tankpit/index.html",
]);

test("published pages contain no em dashes in document text, titles or descriptions", async ({ page }) => {
  const htmlFiles = globSync("**/*.html", { cwd: SITE_ROOT }).sort();
  expect(htmlFiles.length).toBeGreaterThan(0);
  for (const relative of htmlFiles) {
    if (LEGACY_EM_DASH_PAGES.has(relative)) continue;
    const html = readFileSync(new URL(relative, SITE_ROOT), "utf8");
    const visible = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      for (const el of doc.querySelectorAll("script, style")) el.remove();
      const title = doc.title;
      const description = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
      const body = doc.body?.textContent ?? "";
      return `${title}\n${description}\n${body}`;
    }, html);
    expect(visible, relative).not.toContain("\u2014");
  }
});

test("articles stay short and lead with the result", async ({ page }) => {
  const articles = globSync("preview/*/index.html", { cwd: SITE_ROOT }).sort();
  expect(articles.length).toBeGreaterThan(0);
  for (const relative of articles) {
    const urlPath = `/${relative.slice(0, -"index.html".length)}`;
    await page.goto(urlPath);
    const text = await page.evaluate(() => document.body.innerText);
    const words = text.trim().split(/\s+/).length;
    expect(words, `${relative} (${words} words)`).toBeLessThanOrEqual(900);
    const sections = await page.locator("h2.section").count();
    expect(sections, `${relative} (${sections} sections)`).toBeLessThanOrEqual(6);
    await expect(page.locator(".result"), relative).toBeVisible();
    await expect(page.locator(".facts"), relative).toBeVisible();
    const resultFirst = await page.evaluate(() => {
      const result = document.querySelector(".result");
      const prose = document.querySelector(".prose");
      if (!result || !prose) return false;
      return (result.compareDocumentPosition(prose) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(resultFirst, `${relative}: .result must appear before .prose`).toBe(true);
  }
});
