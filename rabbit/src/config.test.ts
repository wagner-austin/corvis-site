import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

function readProductionConfig(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(new URL("../config.json", import.meta.url), "utf8")
  ) as Record<string, unknown>;
}

describe("config", () => {
  it("loads and prepares the real config.json deterministically", () => {
    const raw = readProductionConfig();
    const scene = loadConfig(raw);

    expect(scene.trees).toHaveLength(44);
    expect(scene.trees[0]?.kind).toBe("tree1");
    expect(typeof scene.trees[0]?.worldX).toBe("number");
    expect(scene.trees[0]?.worldZ).toBe(95);
    expect(scene.trees[2]?.kind).toBe("tree2");
    expect(scene.trees[2]?.worldZ).toBe(100);
    expect(scene.trees[43]?.worldZ).toBe(200);
    expect(scene.trees.map((t) => t.worldX)).toEqual(loadConfig(raw).trees.map((t) => t.worldX));
    expect(scene.treeWidths.tree1).toEqual([15, 20, 25, 30, 40, 55, 75, 100, 130]);
    expect(scene.treeWidths.tree2).toEqual([15, 20, 25, 30, 40, 55, 75, 100, 130]);
    expect(scene.bunnyWidths).toEqual({
      walk: 50,
      jump: 50,
      idle: 40,
      walkToIdle: 40,
      walkToTurnAway: 40,
      walkToTurnToward: 40,
      hopAway: 40,
      hopToward: 40,
    });
    expect(scene.grassWidth).toBe(160);
    expect(scene.depthBounds).toEqual({ minZ: -105, maxZ: 55, range: 160 });
    expect(scene.colors).toEqual({
      world: "#e0e0e0",
      actor: "#ffffff",
      foreground: "#e0e0e0",
    });
    expect(scene.audio).toEqual({
      enabled: true,
      volume: 0.5,
      src: "audio/lofi.mp3",
    });
    expect(scene.autorun).toEqual({
      enabled: true,
      idleDelay: 1.5,
      minLeg: 3,
      maxLeg: 9,
      minPause: 0.8,
      maxPause: 3,
      jumpChance: 0.45,
    });
  });

  it("sorts unsorted tree widths ascending", () => {
    const raw = readProductionConfig();
    const sprites = raw.sprites as Record<string, { widths?: number[] }>;
    sprites.tree1 = { widths: [100, 15, 40] };
    const scene = loadConfig(raw);
    expect(scene.treeWidths.tree1).toEqual([15, 40, 100]);
  });

  it("rejects invalid layer, leg, pause, or removed cruft fields", () => {
    expect(() => loadConfig(null)).toThrow();

    const badLayer = readProductionConfig();
    (badLayer.autoLayers as { minLayer: number; maxLayer: number }).minLayer = 31;
    expect(() => loadConfig(badLayer)).toThrow("minLayer");

    const badLeg = readProductionConfig();
    (badLeg.autorun as { minLeg: number; maxLeg: number }).minLeg = 10;
    expect(() => loadConfig(badLeg)).toThrow("minLeg");

    const badPause = readProductionConfig();
    (badPause.autorun as { minPause: number; maxPause: number }).minPause = 5;
    expect(() => loadConfig(badPause)).toThrow("minPause");

    const withCruft = readProductionConfig();
    (withCruft.autorun as Record<string, unknown>).turnChance = 0;
    expect(() => loadConfig(withCruft)).toThrow();

    const withLion = readProductionConfig();
    (withLion.sprites as Record<string, unknown>).lion = {};
    expect(() => loadConfig(withLion)).toThrow();
  });
});
