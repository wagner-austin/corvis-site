import { createHash } from "node:crypto";
import { existsSync, globSync, readFileSync } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";

const SITE_ROOT = new URL("../../_site/", import.meta.url);

interface PixelStats {
  readonly width: number;
  readonly height: number;
  readonly litPixels: number;
  readonly actorPixels: number;
  readonly actorCenterX: number;
  readonly actorCenterY: number;
  readonly forestPixels: number;
}

async function analyzeCanvasShot(locator: Locator): Promise<{
  readonly png: Buffer;
  readonly stats: PixelStats;
}> {
  const png = await locator.screenshot();
  const stats = await locator.page().evaluate(async (bytes: number[]): Promise<PixelStats> => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let litPixels = 0;
    let actorPixels = 0;
    let actorSumX = 0;
    let actorSumY = 0;
    let forestPixels = 0;
    const bottomSplit = Math.floor(canvas.height * 0.72);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const idx = (y * canvas.width + x) * 4;
        const r = data[idx] ?? 0;
        const g = data[idx + 1] ?? 0;
        const b = data[idx + 2] ?? 0;
        if (r > 24 || g > 24 || b > 24) {
          litPixels += 1;
          if (r >= 245 && g >= 245 && b >= 245) {
            actorPixels += 1;
            actorSumX += x;
            actorSumY += y;
          } else if (y < bottomSplit) {
            forestPixels += 1;
          }
        }
      }
    }
    return {
      width: canvas.width,
      height: canvas.height,
      litPixels,
      actorPixels,
      actorCenterX: actorPixels > 0 ? actorSumX / actorPixels : -1,
      actorCenterY: actorPixels > 0 ? actorSumY / actorPixels : -1,
      forestPixels,
    };
  }, Array.from(png));
  return { png, stats };
}

async function countChangedPixels(locator: Locator, before: Buffer, after: Buffer): Promise<number> {
  return locator.page().evaluate(async ([aBytes, bBytes]: [number[], number[]]): Promise<number> => {
    const load = async (bytes: number[]): Promise<ImageData> => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable");
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height);
    };
    const [a, b] = await Promise.all([load(aBytes), load(bBytes)]);
    let changed = 0;
    const len = Math.min(a.data.length, b.data.length);
    for (let i = 0; i < len; i += 4) {
      if (
        Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0)) > 16 ||
        Math.abs((a.data[i + 1] ?? 0) - (b.data[i + 1] ?? 0)) > 16 ||
        Math.abs((a.data[i + 2] ?? 0) - (b.data[i + 2] ?? 0)) > 16
      ) {
        changed += 1;
      }
    }
    return changed;
  }, [Array.from(before), Array.from(after)] as [number[], number[]]);
}

async function waitFrames(page: ReturnType<Locator["page"]>, count: number): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let left = n;
        const step = (): void => {
          left -= 1;
          if (left <= 0) {
            resolve();
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      }),
    count
  );
}

test("the home frame and full-screen rabbit draw visible pixels, walk on input, and load music only after input", async ({ page }) => {
  const mp3BeforeInput: string[] = [];
  page.on("response", (r) => {
    if (r.url().endsWith(".mp3")) mp3BeforeInput.push(r.url());
  });

  await page.goto("/");
  const forest = page.frameLocator("#backdrop").locator("canvas[data-bunny]");
  await expect(forest).toBeVisible();
  const homeShot = await analyzeCanvasShot(forest);
  expect(homeShot.stats.litPixels).toBeGreaterThan(500);
  expect(homeShot.stats.actorPixels).toBeGreaterThan(50);

  await page.goto("/rabbit/");
  const canvas = page.locator("canvas[data-bunny]");
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await analyzeCanvasShot(canvas)).stats.forestPixels).toBeGreaterThan(200);
  const before = await analyzeCanvasShot(canvas);
  expect(before.stats.litPixels).toBeGreaterThan(500);
  expect(before.stats.actorPixels).toBeGreaterThan(50);
  expect(before.stats.actorCenterX).toBeGreaterThan(before.stats.width * 0.3);
  expect(before.stats.actorCenterX).toBeLessThan(before.stats.width * 0.7);
  expect(before.stats.actorCenterY).toBeGreaterThan(before.stats.height * 0.7);
  expect(mp3BeforeInput).toHaveLength(0);

  const music = page.waitForResponse((response) => response.url().endsWith(".mp3"));
  await page.keyboard.down("ArrowRight");
  expect((await music).ok()).toBe(true);
  await expect(canvas).toHaveAttribute("data-bunny", "walk");
  await waitFrames(page, 6);
  const after = await analyzeCanvasShot(canvas);
  await page.keyboard.up("ArrowRight");
  expect(await countChangedPixels(canvas, before.png, after.png)).toBeGreaterThan(200);
});

test("rabbit renders every movement state on keyboard input", async ({ page }, testInfo) => {
  await page.goto("/rabbit/");
  const canvas = page.locator("canvas[data-bunny]");
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await analyzeCanvasShot(canvas)).stats.forestPixels).toBeGreaterThan(200);

  const capture = async (name: string): Promise<Buffer> => {
    const shot = await analyzeCanvasShot(canvas);
    expect(shot.stats.actorPixels, name).toBeGreaterThan(50);
    await testInfo.attach(`${name}.png`, { body: shot.png, contentType: "image/png" });
    return shot.png;
  };

  await page.keyboard.press("r");
  await expect(canvas).toHaveAttribute("data-bunny", "idle");
  const idlePng = await capture("idle");

  await page.keyboard.down("ArrowRight");
  await expect(canvas).toHaveAttribute("data-bunny", "walk");
  await waitFrames(page, 4);
  const walkRightPng = await capture("walk-right");
  await page.keyboard.up("ArrowRight");
  expect(await countChangedPixels(canvas, idlePng, walkRightPng)).toBeGreaterThan(100);

  await page.keyboard.down("ArrowLeft");
  await expect(canvas).toHaveAttribute("data-bunny", "walk");
  await waitFrames(page, 4);
  const walkLeftPng = await capture("walk-left");
  await page.keyboard.up("ArrowLeft");
  expect(await countChangedPixels(canvas, walkRightPng, walkLeftPng)).toBeGreaterThan(100);

  await page.keyboard.press("Space");
  await expect(canvas).toHaveAttribute("data-bunny", "jump");
  await waitFrames(page, 4);
  const jumpPng = await capture("jump");
  expect(await countChangedPixels(canvas, walkLeftPng, jumpPng)).toBeGreaterThan(50);
  await expect(canvas).not.toHaveAttribute("data-bunny", "jump");

  await page.keyboard.down("ArrowUp");
  await expect(canvas).toHaveAttribute("data-bunny", "hop");
  await waitFrames(page, 4);
  const hopAwayPng = await capture("hop-away");
  await page.keyboard.up("ArrowUp");
  expect(await countChangedPixels(canvas, idlePng, hopAwayPng)).toBeGreaterThan(100);

  await page.keyboard.down("ArrowDown");
  await expect(canvas).toHaveAttribute("data-bunny", "hop");
  await waitFrames(page, 4);
  const hopTowardPng = await capture("hop-toward");
  await page.keyboard.up("ArrowDown");
  expect(await countChangedPixels(canvas, hopAwayPng, hopTowardPng)).toBeGreaterThan(50);
});

test("holding an arrow key stops on window blur and hidden tab, and off-screen backdrop pauses", async ({ context, page }) => {
  await page.goto("/");
  const frameCanvas = page.frameLocator("#backdrop").locator("canvas[data-bunny]");
  await expect(frameCanvas).toBeVisible();
  await expect(frameCanvas).toHaveAttribute("data-visible", "true");

  await page.locator("#backdrop").click();
  await page.keyboard.down("ArrowRight");
  await expect(frameCanvas).toHaveAttribute("data-bunny", "walk");

  await page.locator("h1").click();
  await expect(frameCanvas).toHaveAttribute("data-bunny", "idle");
  await page.locator("#backdrop").click();
  await waitFrames(page, 4);
  await expect(frameCanvas).toHaveAttribute("data-bunny", "idle");
  await page.keyboard.up("ArrowRight");

  for (const summary of await page.locator("details > summary").all()) {
    await summary.focus();
    await page.keyboard.press("Enter");
  }
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(frameCanvas).toHaveAttribute("data-visible", "false");
  await frameCanvas.evaluate((el) => {
    el.ownerDocument.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  });
  await waitFrames(page, 10);
  await expect(frameCanvas).toHaveAttribute("data-bunny", "idle");

  await page.locator("#backdrop").scrollIntoViewIfNeeded();
  await expect(frameCanvas).toHaveAttribute("data-visible", "true");
  await expect(frameCanvas).toHaveAttribute("data-bunny", "walk");
  await frameCanvas.evaluate((el) => {
    el.ownerDocument.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight" }));
  });
  await expect(frameCanvas).toHaveAttribute("data-bunny", "idle");

  const rabbitPage = await context.newPage();
  await rabbitPage.goto("/rabbit/");
  const canvas = rabbitPage.locator("canvas[data-bunny]");
  await expect(canvas).toBeVisible();

  await rabbitPage.keyboard.down("ArrowRight");
  await expect(canvas).toHaveAttribute("data-bunny", "walk");

  await rabbitPage.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await expect(canvas).toHaveAttribute("data-bunny", "idle");
  await waitFrames(rabbitPage, 4);
  await expect(canvas).toHaveAttribute("data-bunny", "idle");

  await rabbitPage.keyboard.up("ArrowRight");
  await rabbitPage.keyboard.down("ArrowRight");
  await expect(canvas).toHaveAttribute("data-bunny", "walk");

  await rabbitPage.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(canvas).toHaveAttribute("data-bunny", "idle");
  await waitFrames(rabbitPage, 4);
  await expect(canvas).toHaveAttribute("data-bunny", "idle");

  await rabbitPage.keyboard.up("ArrowRight");
  await rabbitPage.close();
});

test("rabbit bootstraps its hashed bundle through the manifest and cache-busts sprites once each", async ({ page }) => {
  const html = readFileSync(new URL("rabbit/index.html", SITE_ROOT), "utf8");
  expect(html).not.toMatch(/src="\.\/(?:bundle\/app\.[A-Za-z0-9]+\.js|dist\/[^"]+)"/);
  expect(html).toContain("bundle/manifest.json");

  const manifestUrl = new URL("rabbit/bundle/manifest.json", SITE_ROOT);
  expect(existsSync(manifestUrl)).toBe(true);
  const manifest: unknown = JSON.parse(readFileSync(manifestUrl, "utf8"));
  if (typeof manifest !== "object" || manifest === null || !("entry" in manifest) || typeof manifest.entry !== "string") {
    throw new Error("rabbit/bundle/manifest.json must be an object with a string entry");
  }
  expect(manifest.entry).toMatch(/^app\.[A-Za-z0-9]+\.js$/);
  expect(existsSync(new URL(`rabbit/bundle/${manifest.entry}`, SITE_ROOT))).toBe(true);
  expect(existsSync(new URL("rabbit/dist/sprites/lion", SITE_ROOT))).toBe(false);

  const responses: Array<{ url: string; status: number }> = [];
  page.on("response", (response) => responses.push({ url: response.url(), status: response.status() }));
  await page.goto("/rabbit/");
  await expect(page.locator("canvas[data-bunny]")).toBeVisible();

  expect(responses.some((r) => r.url.includes("/rabbit/bundle/manifest.json?v=") && r.status === 200)).toBe(true);
  expect(responses.some((r) => r.url.endsWith(`/rabbit/bundle/${manifest.entry}`) && r.status === 200)).toBe(true);
  expect(responses.some((r) => r.url.includes("/rabbit/dist/io/"))).toBe(false);

  const spriteUrls = responses.filter((r) => r.url.includes("/rabbit/dist/sprites/")).map((r) => r.url);
  expect(spriteUrls.length).toBeGreaterThanOrEqual(15);
  for (const url of spriteUrls) {
    expect(url).toMatch(/\?v=\d+$/);
  }
  expect(new Set(spriteUrls).size).toBe(spriteUrls.length);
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
    await expect(page.locator("details")).toHaveCount(4);
    await expect(page.locator("details[open]")).toHaveCount(0);
    await expect(page.locator("details a")).toHaveCount(12);
    for (const summary of await page.locator("details > summary").all()) {
      await summary.focus();
      await page.keyboard.press("Enter");
    }
    await expect(page.locator("details[open]")).toHaveCount(4);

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
  await expect(page.locator("details a").first()).toHaveAttribute("href", "/preview/coding-agent-workflow/");
  await page.goto("/preview/coding-agent-workflow/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('a[href="/preview/"]')).toHaveCount(0);
  await expect(page.locator('a[href="/"]')).toHaveCount(3);
  await page.goto("/preview/a-board-that-refuses/");
  await page.waitForURL(new URL("/preview/coding-agent-workflow/", root).href);
  await page.goto("/preview/a-page-inside-a-proxy/");
  await page.waitForURL(root);
  await page.goto("/preview/architecture-as-code/");
  await page.waitForURL(root);
});

test("published pages contain no em dashes in document text, titles or descriptions", async ({ page }) => {
  const htmlFiles = globSync("**/*.html", { cwd: SITE_ROOT }).sort();
  expect(htmlFiles.length).toBeGreaterThan(0);
  for (const relative of htmlFiles) {
    const html = readFileSync(new URL(relative, SITE_ROOT), "utf8");
    const visible = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      for (const el of doc.querySelectorAll("script, style, [data-keep-em-dash]")) el.remove();
      const title = doc.title;
      const description = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
      const body = doc.body?.textContent ?? "";
      return `${title}\n${description}\n${body}`;
    }, html);
    expect(visible, relative).not.toContain("\u2014");
  }
});

test("articles stay short and lead with the result", async ({ page }) => {
  const articles = globSync("preview/*/index.html", { cwd: SITE_ROOT })
    .filter((relative) => !readFileSync(new URL(relative, SITE_ROOT), "utf8").includes('http-equiv="refresh"'))
    .sort();
  expect(articles).toHaveLength(12);
  for (const relative of articles) {
    const raw = readFileSync(new URL(relative, SITE_ROOT), "utf8");
    expect(raw.startsWith("<!DOCTYPE html>"), relative).toBe(true);
    expect(raw.startsWith("---"), relative).toBe(false);
    const urlPath = `/${relative.slice(0, -"index.html".length)}`;
    await page.goto(urlPath);
    await expect(page.locator("html.article"), relative).toHaveCount(1);
    await expect(page.locator('link[rel="stylesheet"][href*="/assets/site.css?v="]'), relative).toHaveCount(1);
    await expect(page.locator(".header h1"), relative).toBeVisible();
    await expect(page.locator('footer a[href="/"]'), relative).toBeVisible();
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
