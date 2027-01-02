import { describe, expect, it } from "vitest";
import {
  DEFAULT_CAMERA_Z,
  FAR_Z,
  FOCAL_LENGTH,
  NEAR_Z,
  VISIBLE_DEPTH,
  WORLD_WIDTH,
  calculateDepthBounds,
  layerToWorldZ,
  project,
  scaleToSizeIndex,
  wrapDepth,
  wrapWorldX,
} from "./projection.js";

describe("projection", () => {
  it("maps layer indices to world Z and depth bounds", () => {
    expect(layerToWorldZ(9)).toBe(95);
    expect(layerToWorldZ(30)).toBe(200);
    const bounds = calculateDepthBounds(95);
    expect(bounds).toEqual({
      minZ: 95 - FAR_Z,
      maxZ: 95 - FAR_Z + VISIBLE_DEPTH,
      range: VISIBLE_DEPTH,
    });
  });

  it("clips points outside nearZ and farZ", () => {
    const cam = { x: 0, z: DEFAULT_CAMERA_Z };
    expect(project(0, cam.z + NEAR_Z - 1, cam, 160, 60)).toEqual({
      x: 0,
      y: 0,
      scale: 0,
      visible: false,
    });
    expect(project(0, cam.z + FAR_Z + 1, cam, 160, 60)).toEqual({
      x: 0,
      y: 0,
      scale: 0,
      visible: false,
    });
  });

  it("projects visible world coordinates with depth parallax and clamped scale", () => {
    const cam = { x: 0, z: 0 };
    const near = project(100, 50, cam, 200, 100);
    const far = project(100, 200, cam, 200, 100);
    expect(near.visible).toBe(true);
    expect(far.visible).toBe(true);
    expect(near.scale).toBeCloseTo(FOCAL_LENGTH / 50);
    expect(far.scale).toBeCloseTo(FOCAL_LENGTH / 200);
    expect(near.x).toBeGreaterThan(far.x);
    expect(near.y).toBeGreaterThan(far.y);
    expect(far.x).toBe(100);

    const veryClose = project(0, NEAR_Z, cam, 200, 100);
    expect(veryClose.scale).toBe(1.25);
  });

  it("maps scale to discrete size index", () => {
    expect(scaleToSizeIndex(0.5, 1)).toBe(0);
    expect(scaleToSizeIndex(0, 9)).toBe(0);
    expect(scaleToSizeIndex(0.5, 9)).toBe(4);
    expect(scaleToSizeIndex(1, 9)).toBe(8);
    expect(scaleToSizeIndex(1.5, 9)).toBe(8);
    expect(scaleToSizeIndex(-0.5, 9)).toBe(0);
  });

  it("wraps depth cyclically within [minZ, maxZ)", () => {
    expect(wrapDepth(0, -105, 55)).toBe(0);
    expect(wrapDepth(55, -105, 55)).toBe(-105);
    expect(wrapDepth(65, -105, 55)).toBe(-95);
    expect(wrapDepth(-115, -105, 55)).toBe(45);
  });

  it("wraps worldX relative to camera within WORLD_WIDTH", () => {
    expect(wrapWorldX(100, 0)).toBe(100);
    expect(wrapWorldX(-500, 0)).toBe(-500 + WORLD_WIDTH);
    expect(wrapWorldX(500, 0)).toBe(500 - WORLD_WIDTH);
  });
});
