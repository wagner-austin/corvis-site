import { Container, Sprite, Texture, TilingSprite } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import type { PreparedScene } from "./config.js";
import { DEFAULT_CAMERA_Z, project, scaleToSizeIndex } from "./projection.js";
import {
  asciiToTexture,
  createCanvasTexture,
  measureCharCell,
  mountScene,
  validateSpriteFrames,
  type CanvasContextLike,
  type CanvasLike,
  type SceneDeps,
} from "./scene.js";

function makeFakeCanvas(withContext = true): {
  canvas: CanvasLike;
  fillRects: [number, number, number, number][];
  fillTexts: [string, number, number][];
} {
  const fillRects: [number, number, number, number][] = [];
  const fillTexts: [string, number, number][] = [];
  const ctx: CanvasContextLike = {
    scale: vi.fn(),
    fillStyle: "",
    font: "",
    textBaseline: "alphabetic",
    fillRect: (x, y, w, h) => {
      fillRects.push([x, y, w, h]);
    },
    fillText: (text, x, y) => {
      fillTexts.push([text, x, y]);
    },
  };
  return {
    canvas: {
      width: 0,
      height: 0,
      getContext: () => (withContext ? ctx : null),
    },
    fillRects,
    fillTexts,
  };
}

function makeScene(overrides: Partial<PreparedScene> = {}): PreparedScene {
  return {
    trees: [
      { kind: "tree1", worldX: 0, worldZ: 100 },
      { kind: "tree1", worldX: 0, worldZ: 180 },
      { kind: "tree2", worldX: 50, worldZ: 110 },
      { kind: "tree1", worldX: 390, worldZ: 100 },
    ],
    treeWidths: { tree1: [40, 15], tree2: [15] },
    bunnyWidths: {
      walk: 50,
      jump: 50,
      idle: 40,
      walkToIdle: 40,
      walkToTurnAway: 40,
      walkToTurnToward: 40,
      hopAway: 40,
      hopToward: 40,
    },
    grassWidth: 160,
    depthBounds: { minZ: -105, maxZ: 55, range: 160 },
    scrollSpeed: 90,
    depthSpeed: 30,
    animation: { walk: 120, idle: 500, jump: 58, transition: 85, hop: 150 },
    colors: { world: "#e0e0e0", actor: "#ffffff", foreground: "#e0e0e0" },
    autorun: {
      enabled: true,
      idleDelay: 1.5,
      minLeg: 3,
      maxLeg: 3,
      minPause: 1,
      maxPause: 1,
      jumpChance: 1,
    },
    audio: { enabled: false, volume: 0.5, src: "audio/lofi.mp3" },
    ...overrides,
  };
}

describe("scene", () => {
  it("measures character cell with DOM rect and fallback defaults", () => {
    expect(measureCharCell(document)).toEqual({ w: 6, h: 10 });

    const spy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 6.2, 10.5));
    expect(measureCharCell(document)).toEqual({ w: 6.2, h: 10.5 });
    spy.mockRestore();
  });

  it("bakes ASCII frames with opaque backing rects on non-space runs and rejects missing 2D context", () => {
    const ok = makeFakeCanvas(true);
    const baked = asciiToTexture(
      " AB\nC  ",
      "#ffffff",
      { w: 6, h: 10 },
      2,
      () => ok.canvas,
      () => Texture.EMPTY
    );
    expect(baked.cols).toBe(3);
    expect(baked.rows).toBe(2);
    expect(ok.canvas.width).toBe(36);
    expect(ok.canvas.height).toBe(40);
    expect(ok.fillRects).toEqual([
      [6, 0, 12, 10],
      [0, 10, 6, 10],
    ]);
    expect(ok.fillTexts).toEqual([
      ["AB", 6, 0],
      ["C", 0, 10],
    ]);

    const realTex = createCanvasTexture(document.createElement("canvas"), 2);
    expect(realTex.source.resolution).toBe(2);

    const bad = makeFakeCanvas(false);
    expect(() =>
      asciiToTexture("X", "#ffffff", { w: 6, h: 10 }, 1, () => bad.canvas, () => Texture.EMPTY)
    ).toThrow("2D canvas context unavailable");
  });

  it("validates sprite module exports", () => {
    expect(validateSpriteFrames({ frames: ["a", "b"] }, "p")).toEqual(["a", "b"]);
    expect(() => validateSpriteFrames(null, "p")).toThrow("Invalid sprite module");
    expect(() => validateSpriteFrames({}, "p")).toThrow("Invalid sprite module");
    expect(() => validateSpriteFrames({ frames: [1] }, "p")).toThrow("Invalid sprite frames");
  });

  it("renders centered bunny, depth-sorted grounded trees, wrapping, clamping, autopilot gating, and reset", async () => {
    const stage = new Container();
    const canvas = document.createElement("canvas");
    const state: {
      tick: ((deltaMs: number) => void) | null;
      releaseBunny: (() => void) | null;
      hidden: boolean;
    } = { tick: null, releaseBunny: null, hidden: false };
    const docListeners = new Map<string, ((event: Event) => void)[]>();
    const winListeners = new Map<string, (() => void)[]>();

    const bunnyGate = new Promise<void>((resolve) => {
      state.releaseBunny = resolve;
    });

    const importFrames = vi.fn(async (path: string): Promise<readonly string[]> => {
      if (path.includes("bunny/walk/")) {
        await bunnyGate;
      }
      if (path.includes("tree2")) {
        return [];
      }
      return ["##\n##", "++\n++"];
    });

    let allowRender = true;
    const render = vi.fn((): boolean => allowRender);
    const deps: SceneDeps = {
      app: {
        stage,
        screen: { width: 600, height: 305 },
        canvas,
        render,
        addTick: (fn) => {
          state.tick = fn;
        },
      },
      dpr: 1,
      cell: { w: 6, h: 10 },
      createCanvas: () => makeFakeCanvas(true).canvas,
      createTexture: () => new Texture({ source: Texture.WHITE.source }),
      importFrames,
      inputEnv: {
        addDocListener: (type, handler) => {
          const list = docListeners.get(type) ?? [];
          list.push(handler);
          docListeners.set(type, list);
        },
        addWindowListener: (type, handler) => {
          const list = winListeners.get(type) ?? [];
          list.push(handler);
          winListeners.set(type, list);
        },
        isDocumentHidden: () => state.hidden,
        now: () => 0,
        setTimeoutFn: () => 1 as unknown as ReturnType<typeof setTimeout>,
        clearTimeoutFn: () => undefined,
      },
      audioEnv: {
        createAudio: () => ({ loop: false, volume: 1, play: () => Promise.resolve() }),
        addListener: () => undefined,
        removeListener: () => undefined,
      },
      random: () => 0.1,
    };

    const mountPromise = mountScene(makeScene(), deps);
    await Promise.resolve();
    await Promise.resolve();

    expect(state.tick).not.toBeNull();
    state.tick?.(50);
    expect(render).toHaveBeenCalledTimes(0);

    state.releaseBunny?.();
    await mountPromise;

    const root = stage.children[0] as Container;
    const worldLayer = root.children[0] as Container;
    const actorLayer = root.children[1] as Container;
    const fgLayer = root.children[2] as Container;
    expect(worldLayer.sortableChildren).toBe(true);

    state.tick?.(100);
    const rendersAfterFirstTick = render.mock.calls.length;
    expect(rendersAfterFirstTick).toBe(1);
    state.tick?.(10);
    expect(render).toHaveBeenCalledTimes(rendersAfterFirstTick);
    allowRender = false;
    for (let i = 0; i < 4; i++) {
      state.tick?.(100);
    }
    const callsWhileSkipped = render.mock.calls.length;
    expect(callsWhileSkipped).toBeGreaterThan(rendersAfterFirstTick);
    allowRender = true;
    state.tick?.(10);
    expect(render).toHaveBeenCalledTimes(callsWhileSkipped + 1);
    expect(root.position.y).toBe(5);

    const groundTile = worldLayer.children[0] as TilingSprite;
    const grassTile = fgLayer.children[0] as TilingSprite;
    expect(groundTile.position.y).toBe((30 - 6) * 10);
    expect(grassTile.position.y).toBe((30 - 2) * 10);

    const actorSprite = actorLayer.children[0] as Sprite;
    expect(actorSprite.visible).toBe(true);
    expect(actorSprite.position.x).toBe((Math.floor(100 / 2) - 20) * 6);
    expect(actorSprite.position.y).toBe((30 - 2 - 2) * 10);
    expect(canvas.dataset.bunny).toBe("idle");

    const nearTreeSprites = worldLayer.children.slice(1, 6) as Sprite[];
    const farTreeSprites = worldLayer.children.slice(6, 11) as Sprite[];
    const emptyTreeSprites = worldLayer.children.slice(11, 16) as Sprite[];
    const nearVisible = nearTreeSprites.find((sp) => sp.visible);
    const farVisible = farTreeSprites.find((sp) => sp.visible);
    expect(nearVisible).toBeDefined();
    expect(farVisible).toBeDefined();
    expect(emptyTreeSprites.every((sp) => !sp.visible)).toBe(true);

    const expectedNear = project(0, 100, { x: 0, z: DEFAULT_CAMERA_Z }, 100, 30);
    const expectedSizeWidth = [15, 40][scaleToSizeIndex(expectedNear.scale, 2)] ?? 15;
    expect(nearVisible?.position.x).toBe((expectedNear.x - Math.floor(expectedSizeWidth / 2)) * 6);
    expect(nearVisible?.position.y).toBe((expectedNear.y - 2) * 10);
    expect(nearVisible?.zIndex).toBeGreaterThan(farVisible?.zIndex ?? Infinity);
    expect(groundTile.zIndex).toBeGreaterThan(nearVisible?.zIndex ?? 0);

    const fireKey = (type: "keydown" | "keyup", key: string, repeat = false): void => {
      for (const fn of docListeners.get(type) ?? []) {
        fn(new KeyboardEvent(type, { key, repeat }));
      }
    };

    for (let i = 0; i < 8; i++) {
      state.tick?.(100);
    }
    fireKey("keydown", "x");
    for (let i = 0; i < 12; i++) {
      state.tick?.(100);
    }
    expect(canvas.dataset.bunny).toBe("idle");
    expect(groundTile.tilePosition.x).toBe(0);

    fireKey("keydown", "x", true);
    for (let i = 0; i < 12; i++) {
      state.tick?.(100);
    }
    expect(canvas.dataset.bunny).toBe("idle");
    expect(groundTile.tilePosition.x).toBe(0);

    let sawJump = false;
    for (let i = 0; i < 48; i++) {
      state.tick?.(100);
      if (canvas.dataset.bunny === "jump") {
        sawJump = true;
      }
    }
    expect(sawJump).toBe(true);
    expect(groundTile.tilePosition.x).toBeGreaterThan(0);
    expect(grassTile.tilePosition.x).toBeGreaterThan(0);

    fireKey("keydown", "r");
    state.tick?.(16);
    expect(groundTile.tilePosition.x).toBe(0);
    expect(grassTile.tilePosition.x).toBe(0);

    fireKey("keydown", "ArrowRight");
    state.tick?.(100);
    state.tick?.(100);
    expect(canvas.dataset.bunny).toBe("walk");

    const beforePauseX = groundTile.tilePosition.x;
    state.tick?.(5000);
    expect(groundTile.tilePosition.x).toBeLessThan(beforePauseX);
    expect(Math.abs(groundTile.tilePosition.x - beforePauseX)).toBeLessThanOrEqual(9 * 6);
    expect(grassTile.tilePosition.x).toBe(groundTile.tilePosition.x);

    fireKey("keydown", "r");
    state.tick?.(16);
    expect(canvas.dataset.bunny).toBe("walk");
    expect(Math.abs(groundTile.tilePosition.x)).toBeLessThanOrEqual(12);
    state.tick?.(100);
    expect(groundTile.tilePosition.x).toBeLessThan(-12);

    let jumpedWhileSteering = false;
    for (let i = 0; i < 90; i++) {
      state.tick?.(100);
      if (canvas.dataset.bunny === "jump") {
        jumpedWhileSteering = true;
      }
    }
    expect(jumpedWhileSteering).toBe(false);
    expect(canvas.dataset.bunny).toBe("walk");
    expect(nearTreeSprites.some((sp) => sp.visible)).toBe(true);

    fireKey("keydown", " ");
    state.tick?.(16);
    expect(canvas.dataset.bunny).toBe("jump");

    for (const fn of winListeners.get("blur") ?? []) {
      fn();
    }
    state.tick?.(200);
    expect(canvas.dataset.bunny).toBe("idle");

    fireKey("keydown", "ArrowRight");
    state.tick?.(100);
    state.tick?.(100);
    expect(canvas.dataset.bunny).toBe("walk");

    state.hidden = true;
    for (const fn of docListeners.get("visibilitychange") ?? []) {
      fn(new Event("visibilitychange"));
    }
    state.tick?.(100);
    state.tick?.(100);
    state.tick?.(100);
    expect(canvas.dataset.bunny).toBe("idle");
  });

  it("handles empty grass frame sets cleanly", async () => {
    const stage = new Container();
    const state: { tick: ((deltaMs: number) => void) | null } = { tick: null };
    const deps: SceneDeps = {
      app: {
        stage,
        screen: { width: 600, height: 300 },
        canvas: document.createElement("canvas"),
        render: () => true,
        addTick: (fn) => {
          state.tick = fn;
        },
      },
      dpr: 1,
      cell: { w: 6, h: 10 },
      createCanvas: () => makeFakeCanvas(true).canvas,
      createTexture: () => Texture.EMPTY,
      importFrames: vi.fn((path: string) =>
        Promise.resolve(path.includes("grass") ? [] : ["X"])
      ),
      inputEnv: {
        addDocListener: () => undefined,
        addWindowListener: () => undefined,
        isDocumentHidden: () => false,
        now: () => 0,
        setTimeoutFn: () => 1 as unknown as ReturnType<typeof setTimeout>,
        clearTimeoutFn: () => undefined,
      },
      audioEnv: {
        createAudio: () => ({ loop: false, volume: 1, play: () => Promise.resolve() }),
        addListener: () => undefined,
        removeListener: () => undefined,
      },
      random: () => 0.5,
    };

    await mountScene(makeScene({ trees: [], treeWidths: { tree1: [], tree2: [] } }), deps);
    state.tick?.(16);
    const root = stage.children[0] as Container;
    const fgLayer = root.children[2] as Container;
    expect(fgLayer.children).toHaveLength(0);
  });

  it("blocks autopilot jump while the visitor steers even when idleDelay is zero", async () => {
    const stage = new Container();
    const canvas = document.createElement("canvas");
    const state: { tick: ((deltaMs: number) => void) | null } = { tick: null };
    const docListeners = new Map<string, ((event: Event) => void)[]>();
    const deps: SceneDeps = {
      app: {
        stage,
        screen: { width: 600, height: 300 },
        canvas,
        render: () => true,
        addTick: (fn) => {
          state.tick = fn;
        },
      },
      dpr: 1,
      cell: { w: 6, h: 10 },
      createCanvas: () => makeFakeCanvas(true).canvas,
      createTexture: () => Texture.EMPTY,
      importFrames: vi.fn(() => Promise.resolve(["A", "B", "C"])),
      inputEnv: {
        addDocListener: (type, handler) => {
          const list = docListeners.get(type) ?? [];
          list.push(handler);
          docListeners.set(type, list);
        },
        addWindowListener: () => undefined,
        isDocumentHidden: () => false,
        now: () => 0,
        setTimeoutFn: () => 1 as unknown as ReturnType<typeof setTimeout>,
        clearTimeoutFn: () => undefined,
      },
      audioEnv: {
        createAudio: () => ({ loop: false, volume: 1, play: () => Promise.resolve() }),
        addListener: () => undefined,
        removeListener: () => undefined,
      },
      random: () => 0.99,
    };

    await mountScene(
      makeScene({
        trees: [],
        treeWidths: { tree1: [], tree2: [] },
        autorun: {
          enabled: true,
          idleDelay: 0,
          minLeg: 1,
          maxLeg: 1,
          minPause: 1,
          maxPause: 1,
          jumpChance: 1,
        },
      }),
      deps
    );
    for (const fn of docListeners.get("keydown") ?? []) {
      fn(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    }
    let jumped = false;
    for (let i = 0; i < 20; i++) {
      state.tick?.(100);
      if (canvas.dataset.bunny === "jump") {
        jumped = true;
      }
    }
    expect(jumped).toBe(false);
    expect(canvas.dataset.bunny).toBe("walk");
  });
});
