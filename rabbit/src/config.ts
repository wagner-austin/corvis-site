import { z } from "zod";
import {
  WORLD_WIDTH,
  calculateDepthBounds,
  layerToWorldZ,
  type DepthBounds,
} from "./projection.js";

const positiveInt = z.number().int().positive();
const nonNegative = z.number().min(0);
const colorString = z.string().trim().min(1);

const directionalAnimationSchema = z.strictObject({
  widths: z.tuple([positiveInt]),
  directions: z.tuple([z.literal("left"), z.literal("right")]),
});

const singleAnimationSchema = z.strictObject({
  widths: z.tuple([positiveInt]),
});

const configSchema = z.strictObject({
  sprites: z.strictObject({
    bunny: z.strictObject({
      animations: z.strictObject({
        walk: directionalAnimationSchema,
        jump: directionalAnimationSchema,
        idle: directionalAnimationSchema,
        walk_to_idle: directionalAnimationSchema,
        walk_to_turn_away: directionalAnimationSchema,
        walk_to_turn_toward: directionalAnimationSchema,
        hop_away: singleAnimationSchema,
        hop_toward: singleAnimationSchema,
      }),
    }),
    tree1: z.strictObject({ widths: z.array(positiveInt).min(1) }),
    tree2: z.strictObject({ widths: z.array(positiveInt).min(1) }),
    grass: z.strictObject({ widths: z.tuple([positiveInt]) }),
  }),
  layers: z.array(
    z.strictObject({
      name: z.string().min(1),
      sprites: z.array(z.literal("grass")).min(1),
      layer: z.number().int(),
      tile: z.literal(true),
    })
  ).min(1),
  autoLayers: z.strictObject({
    sprites: z.array(z.enum(["tree1", "tree2"])).min(1),
    minLayer: z.number().int(),
    maxLayer: z.number().int(),
    treesPerLayer: positiveInt,
    seed: z.number().int(),
  }).refine((v) => v.minLayer <= v.maxLayer, {
    message: "autoLayers.minLayer must be <= maxLayer",
  }),
  settings: z.strictObject({
    fps: positiveInt,
    scrollSpeed: nonNegative,
    depthSpeed: nonNegative,
    animation: z.strictObject({
      walk: positiveInt,
      idle: positiveInt,
      jump: positiveInt,
      transition: positiveInt,
      hop: positiveInt,
    }),
  }),
  colors: z.strictObject({
    world: colorString,
    actor: colorString,
    foreground: colorString,
  }),
  autorun: z.strictObject({
    enabled: z.boolean(),
    idleDelay: nonNegative.max(3600),
    minLeg: nonNegative.max(3600),
    maxLeg: nonNegative.max(3600),
    minPause: nonNegative.max(3600),
    maxPause: nonNegative.max(3600),
    jumpChance: nonNegative.max(1),
  }).refine((v) => v.minLeg <= v.maxLeg, {
    message: "autorun.minLeg must not exceed maxLeg",
  }).refine((v) => v.minPause <= v.maxPause, {
    message: "autorun.minPause must not exceed maxPause",
  }),
  audio: z.strictObject({
    enabled: z.boolean(),
    volume: nonNegative.max(1),
    src: z.string().min(1),
  }),
});

export type TreeKind = "tree1" | "tree2";

export interface TreePlacement {
  readonly kind: TreeKind;
  readonly worldX: number;
  readonly worldZ: number;
}

export interface BunnyWidths {
  readonly walk: number;
  readonly jump: number;
  readonly idle: number;
  readonly walkToIdle: number;
  readonly walkToTurnAway: number;
  readonly walkToTurnToward: number;
  readonly hopAway: number;
  readonly hopToward: number;
}

export interface AnimationIntervals {
  readonly walk: number;
  readonly idle: number;
  readonly jump: number;
  readonly transition: number;
  readonly hop: number;
}

export interface AutorunSettings {
  readonly enabled: boolean;
  readonly idleDelay: number;
  readonly minLeg: number;
  readonly maxLeg: number;
  readonly minPause: number;
  readonly maxPause: number;
  readonly jumpChance: number;
}

export interface AudioSettings {
  readonly enabled: boolean;
  readonly volume: number;
  readonly src: string;
}

export interface PreparedScene {
  readonly trees: readonly TreePlacement[];
  readonly treeWidths: Readonly<Record<TreeKind, readonly number[]>>;
  readonly bunnyWidths: BunnyWidths;
  readonly grassWidth: number;
  readonly depthBounds: DepthBounds;
  readonly scrollSpeed: number;
  readonly depthSpeed: number;
  readonly animation: AnimationIntervals;
  readonly colors: {
    readonly world: string;
    readonly actor: string;
    readonly foreground: string;
  };
  readonly autorun: AutorunSettings;
  readonly audio: AudioSettings;
}

function createSeededRandom(seed: number): () => number {
  let state = seed;
  return (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function loadConfig(data: unknown): PreparedScene {
  const parsed = configSchema.parse(data);
  const { autoLayers, sprites, settings, colors, autorun, audio } = parsed;
  const random = createSeededRandom(autoLayers.seed);
  const layerCount = autoLayers.maxLayer - autoLayers.minLayer + 1;
  const trees: TreePlacement[] = [];

  for (let i = 0; i < layerCount; i++) {
    const layerNum = autoLayers.minLayer + i;
    const idx = i % autoLayers.sprites.length;
    const worldZ = layerToWorldZ(layerNum);
    for (const kind of autoLayers.sprites.slice(idx, idx + 1)) {
      for (let t = 0; t < autoLayers.treesPerLayer; t++) {
        const baseX = (t / autoLayers.treesPerLayer) * WORLD_WIDTH - WORLD_WIDTH / 2;
        const offset = (random() - 0.5) * 200;
        trees.push({ kind, worldX: Math.round(baseX + offset) + 0, worldZ });
      }
    }
  }

  return {
    trees,
    treeWidths: {
      tree1: [...sprites.tree1.widths].sort((a, b) => a - b),
      tree2: [...sprites.tree2.widths].sort((a, b) => a - b),
    },
    bunnyWidths: {
      walk: sprites.bunny.animations.walk.widths[0],
      jump: sprites.bunny.animations.jump.widths[0],
      idle: sprites.bunny.animations.idle.widths[0],
      walkToIdle: sprites.bunny.animations.walk_to_idle.widths[0],
      walkToTurnAway: sprites.bunny.animations.walk_to_turn_away.widths[0],
      walkToTurnToward: sprites.bunny.animations.walk_to_turn_toward.widths[0],
      hopAway: sprites.bunny.animations.hop_away.widths[0],
      hopToward: sprites.bunny.animations.hop_toward.widths[0],
    },
    grassWidth: sprites.grass.widths[0],
    depthBounds: calculateDepthBounds(layerToWorldZ(autoLayers.minLayer)),
    scrollSpeed: settings.scrollSpeed,
    depthSpeed: settings.depthSpeed,
    animation: settings.animation,
    colors,
    autorun,
    audio,
  };
}
