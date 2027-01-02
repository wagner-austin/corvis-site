import type { RawSceneConfig } from "./prepare-scene.js";

export const SCENE_CONFIG = {
  sprites: {
    bunny: {
      animations: {
        walk: { widths: [50], directions: ["left", "right"] },
        jump: { widths: [50], directions: ["left", "right"] },
        idle: { widths: [40], directions: ["left", "right"] },
        walk_to_idle: { widths: [40], directions: ["left", "right"] },
        walk_to_turn_away: { widths: [40], directions: ["left", "right"] },
        walk_to_turn_toward: { widths: [40], directions: ["left", "right"] },
        hop_away: { widths: [40] },
        hop_toward: { widths: [40] },
      },
    },
    tree1: { widths: [15, 20, 25, 30, 40, 55, 75, 100, 130] },
    tree2: { widths: [15, 20, 25, 30, 40, 55, 75, 100, 130] },
    grass: { widths: [160] },
  },
  layers: [{ name: "grass-front", sprites: ["grass"], layer: 6, tile: true }],
  autoLayers: {
    sprites: ["tree1", "tree2"],
    minLayer: 9,
    maxLayer: 30,
    treesPerLayer: 2,
    seed: 42,
  },
  settings: {
    fps: 60,
    scrollSpeed: 90,
    depthSpeed: 30,
    animation: {
      walk: 120,
      idle: 500,
      jump: 58,
      transition: 85,
      hop: 150,
    },
  },
  colors: {
    world: "#e0e0e0",
    actor: "#ffffff",
    foreground: "#e0e0e0",
  },
  autorun: {
    enabled: true,
    idleDelay: 1.5,
    minLeg: 3,
    maxLeg: 9,
    minPause: 0.8,
    maxPause: 3,
    jumpChance: 0.45,
  },
  audio: {
    enabled: true,
    volume: 0.5,
    src: "audio/lofi.mp3",
  },
} as const satisfies RawSceneConfig;
