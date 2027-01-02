import {
  CanvasSource,
  Container,
  Sprite,
  Texture,
  TilingSprite,
} from "pixi.js";
import type { PreparedScene, TreeKind } from "./config.js";
import {
  DEFAULT_CAMERA_Z,
  VISIBLE_DEPTH,
  WRAP_ITERATIONS,
  project,
  scaleToSizeIndex,
  wrapWorldX,
  type Camera,
} from "./projection.js";
import {
  DORMANT_AUTOPILOT,
  NEUTRAL_INTENT,
  advanceBunnyAnimation,
  advanceCamera,
  applyIntentChange,
  createBunnyState,
  getBunnyAnimKey,
  intentsEqual,
  isNeutralIntent,
  requestBunnyJump,
  stepAutopilot,
  type AutopilotState,
  type BunnyAnimKey,
  type BunnyFrameCounts,
  type MovementIntent,
} from "./bunny.js";
import { setupInput, type InputEnv } from "./input.js";
import { setupAudio, type AudioEnv } from "./audio.js";

const BG_COLOR = "#0a0a0a";
const FONT = '10px "Courier New", monospace';
const LAYER_ANIM_MS = 400;

export const GROUND_TILE = [
  "                                                            ",
  "      .                  .                .                 ",
  "  .       .      +           .       .          .     +     ",
  "     .        .      .   +       .        .  +      .    .  ",
  " .      + .      .  .      . .      +  .      .   .     .   ",
  "   . .     .  +    .   . .    .  .     . +     . .   +   .  ",
] as const;

export interface CharMetrics {
  readonly w: number;
  readonly h: number;
}

export interface BakedFrame {
  readonly tex: Texture;
  readonly cols: number;
  readonly rows: number;
}

export type CanvasContextLike = Pick<
  CanvasRenderingContext2D,
  "scale" | "fillStyle" | "font" | "textBaseline" | "fillRect" | "fillText"
>;

export interface CanvasLike {
  width: number;
  height: number;
  getContext: (type: "2d") => CanvasContextLike | null;
}

export interface PixiHost {
  readonly stage: Container;
  readonly screen: { readonly width: number; readonly height: number };
  readonly canvas: HTMLCanvasElement;
  readonly render: () => boolean;
  readonly addTick: (fn: (deltaMs: number) => void) => void;
}

export interface SceneDeps {
  readonly app: PixiHost;
  readonly dpr: number;
  readonly cell: CharMetrics;
  readonly createCanvas: () => CanvasLike;
  readonly createTexture: (canvas: CanvasLike, dpr: number) => Texture;
  readonly importFrames: (path: string) => Promise<readonly string[]>;
  readonly inputEnv: InputEnv;
  readonly audioEnv: AudioEnv;
  readonly random: () => number;
}

export function measureCharCell(doc: Document): CharMetrics {
  const pre = doc.createElement("pre");
  pre.style.position = "absolute";
  pre.style.visibility = "hidden";
  pre.style.fontFamily = '"Courier New", monospace';
  pre.style.fontSize = "10px";
  pre.style.lineHeight = "1.0";
  pre.style.whiteSpace = "pre";
  pre.textContent = "X";
  doc.body.appendChild(pre);
  const rect = pre.getBoundingClientRect();
  pre.remove();
  return {
    w: rect.width > 0 ? rect.width : 6,
    h: rect.height > 0 ? rect.height : 10,
  };
}

export function createCanvasTexture(canvas: CanvasLike, dpr: number): Texture {
  const source = new CanvasSource({
    resource: canvas as HTMLCanvasElement,
    resolution: dpr,
    scaleMode: "nearest",
  });
  return new Texture({ source });
}

export function asciiToTexture(
  text: string,
  color: string,
  cell: CharMetrics,
  dpr: number,
  createCanvas: () => CanvasLike,
  createTexture: (canvas: CanvasLike, dpr: number) => Texture
): BakedFrame {
  const lines = text.split("\n");
  const rows = lines.length;
  let cols = 1;
  for (const line of lines) {
    if (line.length > cols) {
      cols = line.length;
    }
  }

  const canvas = createCanvas();
  canvas.width = Math.max(1, Math.round(cols * cell.w * dpr));
  canvas.height = Math.max(1, Math.round(rows * cell.h * dpr));
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    throw new Error("2D canvas context unavailable");
  }

  const runs: { readonly r: number; readonly start: number; readonly text: string }[] = [];
  for (const [r, line] of lines.entries()) {
    let c = 0;
    while (c < line.length) {
      if (line.charAt(c) === " ") {
        c += 1;
        continue;
      }
      const start = c;
      while (c < line.length && line.charAt(c) !== " ") {
        c += 1;
      }
      runs.push({ r, start, text: line.slice(start, c) });
    }
  }

  ctx.scale(dpr, dpr);
  ctx.fillStyle = BG_COLOR;
  for (const run of runs) {
    const x0 = Math.floor(run.start * cell.w);
    const x1 = Math.ceil((run.start + run.text.length) * cell.w);
    const y0 = Math.floor(run.r * cell.h);
    const y1 = Math.ceil((run.r + 1) * cell.h);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }

  ctx.font = FONT;
  ctx.textBaseline = "top";
  ctx.fillStyle = color;
  for (const run of runs) {
    ctx.fillText(run.text, run.start * cell.w, run.r * cell.h);
  }

  return { tex: createTexture(canvas, dpr), cols, rows };
}

export function validateSpriteFrames(module: unknown, path: string): readonly string[] {
  if (module === null || typeof module !== "object" || !("frames" in module)) {
    throw new Error(`Invalid sprite module at ${path}`);
  }
  const frames: unknown = module.frames;
  if (!Array.isArray(frames) || frames.some((f) => typeof f !== "string")) {
    throw new Error(`Invalid sprite frames at ${path}`);
  }
  return frames as readonly string[];
}

interface LazyFrameList {
  readonly raw: readonly string[];
  readonly color: string;
  readonly cache: (BakedFrame | undefined)[];
}

function makeLazyFrames(raw: readonly string[], color: string): LazyFrameList {
  return { raw, color, cache: new Array<BakedFrame | undefined>(raw.length) };
}

function withBakedFrame(
  list: LazyFrameList,
  index: number,
  bake: (text: string, color: string) => BakedFrame,
  apply: (frame: BakedFrame) => void
): boolean {
  const existing = list.cache[index];
  if (existing !== undefined) {
    apply(existing);
    return true;
  }
  for (const raw of list.raw.slice(index, index + 1)) {
    const baked = bake(raw, list.color);
    list.cache[index] = baked;
    apply(baked);
    return true;
  }
  return false;
}

interface TreeRuntime {
  readonly kind: TreeKind;
  worldX: number;
  readonly worldZ: number;
  readonly sprites: readonly Sprite[];
}

interface TreeSizeEntry {
  readonly width: number;
  readonly frames: LazyFrameList;
}

export async function mountScene(
  scene: PreparedScene,
  deps: SceneDeps
): Promise<void> {
  const { app, dpr, cell, createCanvas, createTexture, importFrames } = deps;
  const bake = (text: string, color: string): BakedFrame =>
    asciiToTexture(text, color, cell, dpr, createCanvas, createTexture);

  const root = new Container();
  const worldLayer = new Container();
  worldLayer.sortableChildren = true;
  const actorLayer = new Container();
  const fgLayer = new Container();
  root.addChild(worldLayer, actorLayer, fgLayer);
  app.stage.addChild(root);

  const groundFrame = bake(GROUND_TILE.join("\n"), scene.colors.world);
  const groundTile = new TilingSprite({
    texture: groundFrame.tex,
    width: app.screen.width,
    height: groundFrame.rows * cell.h,
  });
  groundTile.zIndex = 100000;
  worldLayer.addChild(groundTile);

  const wrapCount = WRAP_ITERATIONS * 2 + 1;
  const trees: TreeRuntime[] = scene.trees.map((placement) => {
    const sprites: Sprite[] = [];
    for (let i = 0; i < wrapCount; i++) {
      const sp = new Sprite(Texture.EMPTY);
      sp.visible = false;
      worldLayer.addChild(sp);
      sprites.push(sp);
    }
    return {
      kind: placement.kind,
      worldX: placement.worldX,
      worldZ: placement.worldZ,
      sprites,
    };
  });

  const treeSizes: Record<TreeKind, TreeSizeEntry[]> = { tree1: [], tree2: [] };
  let grassLayer: { readonly tile: TilingSprite; readonly frames: LazyFrameList } | null = null;
  let bunnyAssets: {
    readonly frames: Record<BunnyAnimKey, LazyFrameList>;
    readonly counts: BunnyFrameCounts;
  } | null = null;
  const actorSprite = new Sprite(Texture.EMPTY);
  actorSprite.visible = false;
  actorLayer.addChild(actorSprite);

  const bunnyState = createBunnyState();
  let camera: Camera = { x: 0, z: DEFAULT_CAMERA_Z };
  let userIntent: MovementIntent = NEUTRAL_INTENT;
  let autopilotIntent: MovementIntent = NEUTRAL_INTENT;
  let activeIntent: MovementIntent = NEUTRAL_INTENT;
  let autopilotState: AutopilotState = DORMANT_AUTOPILOT;
  let idleSeconds = 0;
  let layerAnimAcc = 0;
  let layerFrame = 0;
  let loadedTrees = 0;
  let lastRenderKey = "";

  const syncIntent = (counts: BunnyFrameCounts): void => {
    const next = isNeutralIntent(userIntent) ? autopilotIntent : userIntent;
    if (intentsEqual(activeIntent, next)) {
      return;
    }
    const previous = activeIntent;
    activeIntent = next;
    applyIntentChange(previous, next, bunnyState, counts);
  };

  setupAudio(scene.audio, deps.audioEnv);

  app.addTick((rawDeltaMs: number): void => {
    const deltaMs = Math.min(rawDeltaMs, 100);
    const deltaSec = deltaMs / 1000;
    const cols = Math.floor(app.screen.width / cell.w);
    const rows = Math.floor(app.screen.height / cell.h);
    root.position.set(0, app.screen.height - rows * cell.h);

    if (bunnyAssets === null) {
      return;
    }
    const { frames: bunnyFrames, counts: bunnyCounts } = bunnyAssets;

    if (isNeutralIntent(userIntent)) {
      idleSeconds += deltaSec;
    } else {
      idleSeconds = 0;
    }

    const auto = stepAutopilot(
      autopilotState,
      deltaSec,
      idleSeconds,
      bunnyState.facingRight,
      scene.autorun,
      deps.random
    );
    autopilotState = auto.state;
    autopilotIntent = auto.intent;
    if (auto.jump && isNeutralIntent(userIntent)) {
      requestBunnyJump(bunnyState, bunnyCounts);
    }
    syncIntent(bunnyCounts);

    advanceBunnyAnimation(
      bunnyState,
      bunnyCounts,
      scene.animation,
      deltaMs,
      activeIntent
    );
    camera = advanceCamera(
      camera,
      bunnyState,
      activeIntent,
      deltaSec,
      scene.scrollSpeed,
      scene.depthSpeed,
      scene.depthBounds
    );

    layerAnimAcc += deltaMs;
    if (layerAnimAcc >= LAYER_ANIM_MS) {
      layerAnimAcc -= LAYER_ANIM_MS;
      layerFrame += 1;
    }

    app.canvas.dataset.bunny = bunnyState.animation.kind;

    const bunnyKey = getBunnyAnimKey(bunnyState);
    const bunnyIdx = bunnyState.animation.frameIdx;
    const renderKey = `${String(app.screen.width)}:${String(app.screen.height)}:${String(Math.floor(camera.x))}:${String(Math.round(camera.z * 100))}:${String(layerFrame)}:${bunnyKey}:${String(bunnyIdx)}:${String(loadedTrees)}:${grassLayer !== null ? "1" : "0"}`;
    if (renderKey === lastRenderKey) {
      return;
    }

    const scrollPx = -Math.floor(camera.x) * cell.w + 0;
    groundTile.width = app.screen.width;
    groundTile.position.set(0, (rows - groundFrame.rows) * cell.h);
    groundTile.tilePosition.x = scrollPx;

    if (grassLayer !== null) {
      const target = grassLayer;
      withBakedFrame(
        target.frames,
        layerFrame % target.frames.raw.length,
        bake,
        (grassFrame) => {
          target.tile.texture = grassFrame.tex;
          target.tile.width = app.screen.width;
          target.tile.position.set(0, (rows - grassFrame.rows) * cell.h);
          target.tile.tilePosition.x = scrollPx;
        }
      );
    }

    const frames = bunnyFrames[bunnyKey];
    const idx = Math.max(0, Math.min(bunnyIdx, frames.raw.length - 1));
    withBakedFrame(frames, idx, bake, (frame) => {
      actorSprite.texture = frame.tex;
      actorSprite.visible = true;
      const bunnyCol = Math.floor(cols / 2) - 20;
      const bunnyRow = rows - frame.rows - 2;
      actorSprite.position.set(bunnyCol * cell.w, bunnyRow * cell.h);
    });

    for (const tree of trees) {
      tree.worldX = wrapWorldX(tree.worldX, camera.x);
      const sizes = treeSizes[tree.kind];
      for (const [wi, sp] of tree.sprites.entries()) {
        const effectiveZ = tree.worldZ + (WRAP_ITERATIONS - wi) * VISIBLE_DEPTH;
        const screen = project(tree.worldX, effectiveZ, camera, cols, rows);
        if (!screen.visible || sizes.length === 0) {
          sp.visible = false;
          continue;
        }
        const sIdx = scaleToSizeIndex(screen.scale, sizes.length);
        for (const sizeEntry of sizes.slice(sIdx, sIdx + 1)) {
          const spriteCol = screen.x - Math.floor(sizeEntry.width / 2);
          if (spriteCol + sizeEntry.width <= 0 || spriteCol >= cols) {
            sp.visible = false;
            continue;
          }
          const frameIdx =
            sizeEntry.frames.raw.length > 0
              ? layerFrame % sizeEntry.frames.raw.length
              : 0;
          const drawn = withBakedFrame(sizeEntry.frames, frameIdx, bake, (frame) => {
            const spriteRow = screen.y - frame.rows;
            sp.texture = frame.tex;
            sp.position.set(spriteCol * cell.w, spriteRow * cell.h);
            sp.zIndex = 10000 - effectiveZ;
            sp.visible = true;
          });
          if (!drawn) {
            sp.visible = false;
          }
        }
      }
    }

    if (app.render()) {
      lastRenderKey = renderKey;
    }
  });

  const rawGrass = await importFrames(`dist/sprites/grass/w${String(scene.grassWidth)}.js`);
  const loadedGrass = makeLazyFrames(rawGrass, scene.colors.foreground);
  withBakedFrame(loadedGrass, 0, bake, (firstGrass) => {
    const tile = new TilingSprite({
      texture: firstGrass.tex,
      width: app.screen.width,
      height: firstGrass.rows * cell.h,
    });
    fgLayer.addChild(tile);
    grassLayer = { tile, frames: loadedGrass };
  });

  const loadBunny = async (path: string): Promise<LazyFrameList> =>
    makeLazyFrames(await importFrames(path), scene.colors.actor);

  const bw = scene.bunnyWidths;
  const [
    walkLeft,
    walkRight,
    jumpLeft,
    jumpRight,
    idleLeft,
    idleRight,
    walkToIdleLeft,
    walkToIdleRight,
    walkToTurnAwayLeft,
    walkToTurnAwayRight,
    walkToTurnTowardLeft,
    walkToTurnTowardRight,
    hopAway,
    hopToward,
  ] = await Promise.all([
    loadBunny(`dist/sprites/bunny/walk/w${String(bw.walk)}_left.js`),
    loadBunny(`dist/sprites/bunny/walk/w${String(bw.walk)}_right.js`),
    loadBunny(`dist/sprites/bunny/jump/w${String(bw.jump)}_left.js`),
    loadBunny(`dist/sprites/bunny/jump/w${String(bw.jump)}_right.js`),
    loadBunny(`dist/sprites/bunny/idle/w${String(bw.idle)}_left.js`),
    loadBunny(`dist/sprites/bunny/idle/w${String(bw.idle)}_right.js`),
    loadBunny(`dist/sprites/bunny/walk_to_idle/w${String(bw.walkToIdle)}_left.js`),
    loadBunny(`dist/sprites/bunny/walk_to_idle/w${String(bw.walkToIdle)}_right.js`),
    loadBunny(`dist/sprites/bunny/walk_to_turn_away/w${String(bw.walkToTurnAway)}_left.js`),
    loadBunny(`dist/sprites/bunny/walk_to_turn_away/w${String(bw.walkToTurnAway)}_right.js`),
    loadBunny(`dist/sprites/bunny/walk_to_turn_toward/w${String(bw.walkToTurnToward)}_left.js`),
    loadBunny(`dist/sprites/bunny/walk_to_turn_toward/w${String(bw.walkToTurnToward)}_right.js`),
    loadBunny(`dist/sprites/bunny/hop_away/w${String(bw.hopAway)}.js`),
    loadBunny(`dist/sprites/bunny/hop_toward/w${String(bw.hopToward)}.js`),
  ]);

  const frameMap: Record<BunnyAnimKey, LazyFrameList> = {
    walkLeft,
    walkRight,
    jumpLeft,
    jumpRight,
    idleLeft,
    idleRight,
    walkToIdleLeft,
    walkToIdleRight,
    walkToTurnAwayLeft,
    walkToTurnAwayRight,
    walkToTurnTowardLeft,
    walkToTurnTowardRight,
    hopAway,
    hopToward,
  };
  const countMap: BunnyFrameCounts = {
    walkLeft: walkLeft.raw.length,
    walkRight: walkRight.raw.length,
    jumpLeft: jumpLeft.raw.length,
    jumpRight: jumpRight.raw.length,
    idleLeft: idleLeft.raw.length,
    idleRight: idleRight.raw.length,
    walkToIdleLeft: walkToIdleLeft.raw.length,
    walkToIdleRight: walkToIdleRight.raw.length,
    walkToTurnAwayLeft: walkToTurnAwayLeft.raw.length,
    walkToTurnAwayRight: walkToTurnAwayRight.raw.length,
    walkToTurnTowardLeft: walkToTurnTowardLeft.raw.length,
    walkToTurnTowardRight: walkToTurnTowardRight.raw.length,
    hopAway: hopAway.raw.length,
    hopToward: hopToward.raw.length,
  };
  bunnyAssets = { frames: frameMap, counts: countMap };

  setupInput(
    {
      onIntent: (intent: MovementIntent): void => {
        userIntent = intent;
        syncIntent(countMap);
      },
      onJump: (): void => {
        requestBunnyJump(bunnyState, countMap);
      },
      onReset: (): void => {
        camera = { x: 0, z: DEFAULT_CAMERA_Z };
      },
      onActivity: (): void => {
        idleSeconds = 0;
      },
    },
    deps.inputEnv
  );

  const byWidth = new Map<number, TreeKind[]>();
  for (const kind of ["tree1", "tree2"] as const) {
    for (const width of scene.treeWidths[kind]) {
      const group = byWidth.get(width) ?? [];
      group.push(kind);
      byWidth.set(width, group);
    }
  }
  const sortedGroups = [...byWidth.entries()].sort(([a], [b]) => a - b);
  const loadGroup = async ([width, kinds]: readonly [number, TreeKind[]]): Promise<
    { readonly kind: TreeKind; readonly width: number; readonly raw: readonly string[] }[]
  > =>
    Promise.all(
      kinds.map(async (kind) => ({
        kind,
        width,
        raw: await importFrames(`dist/sprites/${kind}/w${String(width)}.js`),
      }))
    );

  const [firstGroup, ...restGroups] = sortedGroups;
  if (firstGroup !== undefined) {
    const firstBatch = await loadGroup(firstGroup);
    for (const item of firstBatch) {
      treeSizes[item.kind].push({
        width: item.width,
        frames: makeLazyFrames(item.raw, scene.colors.world),
      });
    }
    loadedTrees += firstBatch.length;
  }

  const remaining = await Promise.all(restGroups.map(loadGroup));
  for (const batch of remaining) {
    for (const item of batch) {
      treeSizes[item.kind].push({
        width: item.width,
        frames: makeLazyFrames(item.raw, scene.colors.world),
      });
    }
    loadedTrees += batch.length;
  }
}
