import { z } from "zod";
import { prepareScene, type PreparedScene } from "./prepare-scene.js";

export type {
  AnimationIntervals,
  AudioSettings,
  AutorunSettings,
  BunnyWidths,
  PreparedScene,
  RawSceneConfig,
  SceneColors,
  TreeKind,
  TreePlacement,
} from "./prepare-scene.js";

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
    error: "autoLayers.minLayer must be <= maxLayer",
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
    error: "autorun.minLeg must not exceed maxLeg",
  }).refine((v) => v.minPause <= v.maxPause, {
    error: "autorun.minPause must not exceed maxPause",
  }),
  audio: z.strictObject({
    enabled: z.boolean(),
    volume: nonNegative.max(1),
    src: z.string().min(1),
  }),
});

export function loadConfig(data: unknown): PreparedScene {
  return prepareScene(configSchema.parse(data));
}
