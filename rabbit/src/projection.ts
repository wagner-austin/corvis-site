export interface Camera {
  readonly x: number;
  readonly z: number;
}

export interface DepthBounds {
  readonly minZ: number;
  readonly maxZ: number;
  readonly range: number;
}

export interface ScreenPosition {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly visible: boolean;
}

export const WORLD_WIDTH = 800;
export const DEFAULT_CAMERA_Z = 52;
export const FOCAL_LENGTH = 50;
export const HORIZON_Y = 0.12;
export const NEAR_Z = 40;
export const FAR_Z = 200;
export const VISIBLE_DEPTH = FAR_Z - NEAR_Z;
export const GROUND_Y = 0.85;
export const PARALLAX_STRENGTH = 0.5;
export const WRAP_ITERATIONS = 2;

export function layerToWorldZ(layer: number): number {
  return 50 + layer * 5;
}

export function calculateDepthBounds(minTreeWorldZ: number): DepthBounds {
  const minZ = minTreeWorldZ - FAR_Z;
  return {
    minZ,
    maxZ: minZ + VISIBLE_DEPTH,
    range: VISIBLE_DEPTH,
  };
}

export function project(
  worldX: number,
  worldZ: number,
  camera: Camera,
  cols: number,
  rows: number
): ScreenPosition {
  const relativeZ = worldZ - camera.z;

  if (relativeZ < NEAR_Z || relativeZ > FAR_Z) {
    return { x: 0, y: 0, scale: 0, visible: false };
  }

  const relativeX = worldX - camera.x;
  const centerX = cols / 2;
  const horizonRow = rows * HORIZON_Y;
  const groundRow = rows * GROUND_Y;
  const scale = FOCAL_LENGTH / relativeZ;
  const normalizedDepth = (relativeZ - NEAR_Z) / VISIBLE_DEPTH;
  const xParallax = (1 - normalizedDepth) * PARALLAX_STRENGTH;
  const screenX = centerX + relativeX * xParallax;
  const screenY = horizonRow + (groundRow - horizonRow) * scale;

  return {
    x: Math.round(screenX),
    y: Math.round(screenY),
    scale: Math.min(Math.max(scale, 0), 1.5),
    visible: true,
  };
}

export function scaleToSizeIndex(scale: number, sizeCount: number): number {
  if (sizeCount <= 1) {
    return 0;
  }
  const normalized = Math.min(Math.max(scale, 0), 1);
  return Math.round(normalized * (sizeCount - 1));
}

export function wrapDepth(cameraZ: number, minZ: number, maxZ: number): number {
  if (cameraZ >= minZ && cameraZ < maxZ) {
    return cameraZ;
  }
  const range = maxZ - minZ;
  const wrapped = (((cameraZ - minZ) % range) + range) % range;
  return minZ + wrapped;
}

export function wrapWorldX(worldX: number, cameraX: number): number {
  const relativeX = worldX - cameraX;
  const halfWorld = WORLD_WIDTH / 2;
  if (relativeX < -halfWorld) {
    return worldX + WORLD_WIDTH;
  }
  if (relativeX > halfWorld) {
    return worldX - WORLD_WIDTH;
  }
  return worldX;
}
