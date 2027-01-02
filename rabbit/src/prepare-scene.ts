import {
  WORLD_WIDTH,
  calculateDepthBounds,
  layerToWorldZ,
  type DepthBounds,
} from "./projection.js";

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

export interface SceneColors {
  readonly world: string;
  readonly actor: string;
  readonly foreground: string;
}

export interface RawSceneConfig {
  readonly sprites: {
    readonly bunny: {
      readonly animations: {
        readonly walk: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly jump: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly idle: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly walk_to_idle: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly walk_to_turn_away: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly walk_to_turn_toward: { readonly widths: readonly [number]; readonly directions: readonly ["left", "right"] };
        readonly hop_away: { readonly widths: readonly [number] };
        readonly hop_toward: { readonly widths: readonly [number] };
      };
    };
    readonly tree1: { readonly widths: readonly number[] };
    readonly tree2: { readonly widths: readonly number[] };
    readonly grass: { readonly widths: readonly [number] };
  };
  readonly layers: readonly {
    readonly name: string;
    readonly sprites: readonly "grass"[];
    readonly layer: number;
    readonly tile: true;
  }[];
  readonly autoLayers: {
    readonly sprites: readonly TreeKind[];
    readonly minLayer: number;
    readonly maxLayer: number;
    readonly treesPerLayer: number;
    readonly seed: number;
  };
  readonly settings: {
    readonly fps: number;
    readonly scrollSpeed: number;
    readonly depthSpeed: number;
    readonly animation: AnimationIntervals;
  };
  readonly colors: SceneColors;
  readonly autorun: AutorunSettings;
  readonly audio: AudioSettings;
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
  readonly colors: SceneColors;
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

export function prepareScene(parsed: RawSceneConfig): PreparedScene {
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
