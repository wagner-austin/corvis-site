import type { AnimationIntervals, AutorunSettings } from "./config.js";
import { wrapDepth, type Camera, type DepthBounds } from "./projection.js";

export type HorizontalInput = "left" | "right" | null;
export type VerticalInput = "up" | "down" | null;

export interface MovementIntent {
  readonly horizontal: HorizontalInput;
  readonly vertical: VerticalInput;
  readonly running: boolean;
}

export const RUN_SPEED_MULTIPLIER = 1.8;
export const NEUTRAL_INTENT: MovementIntent = {
  horizontal: null,
  vertical: null,
  running: false,
};

export type BunnyAnimKey =
  | "walkLeft"
  | "walkRight"
  | "jumpLeft"
  | "jumpRight"
  | "idleLeft"
  | "idleRight"
  | "walkToIdleLeft"
  | "walkToIdleRight"
  | "walkToTurnAwayLeft"
  | "walkToTurnAwayRight"
  | "walkToTurnTowardLeft"
  | "walkToTurnTowardRight"
  | "hopAway"
  | "hopToward";

export type BunnyFrameCounts = Readonly<Record<BunnyAnimKey, number>>;

export type TransitionType =
  | "idle_to_walk"
  | "walk_to_idle"
  | "walk_to_turn_away"
  | "walk_to_turn_toward";

export type PendingAction = "walk" | "jump" | "hop_away" | "hop_toward" | null;

export type BunnyAnimation =
  | { readonly kind: "idle"; frameIdx: number }
  | { readonly kind: "walk"; frameIdx: number }
  | { readonly kind: "jump"; frameIdx: number }
  | { readonly kind: "hop"; readonly direction: "away" | "toward"; frameIdx: number }
  | {
      readonly kind: "transition";
      readonly type: TransitionType;
      frameIdx: number;
      readonly pendingAction: PendingAction;
    };

export interface BunnyState {
  facingRight: boolean;
  animation: BunnyAnimation;
  elapsedMs: number;
}

export type AutopilotState =
  | { readonly kind: "dormant" }
  | { readonly kind: "pause"; readonly remaining: number }
  | {
      readonly kind: "walk";
      readonly direction: "left" | "right";
      readonly remaining: number;
      readonly jumpAt: number | null;
    };

export const DORMANT_AUTOPILOT: AutopilotState = { kind: "dormant" };

export function createBunnyState(): BunnyState {
  return {
    facingRight: false,
    animation: { kind: "idle", frameIdx: 0 },
    elapsedMs: 0,
  };
}

export function isNeutralIntent(intent: MovementIntent): boolean {
  return intent.horizontal === null && intent.vertical === null;
}

export function intentsEqual(a: MovementIntent, b: MovementIntent): boolean {
  return (
    a.horizontal === b.horizontal &&
    a.vertical === b.vertical &&
    a.running === b.running
  );
}

export function getBunnyAnimKey(state: BunnyState): BunnyAnimKey {
  const anim = state.animation;
  switch (anim.kind) {
    case "idle":
      return state.facingRight ? "idleRight" : "idleLeft";
    case "walk":
      return state.facingRight ? "walkRight" : "walkLeft";
    case "jump":
      return state.facingRight ? "jumpRight" : "jumpLeft";
    case "hop":
      return anim.direction === "away" ? "hopAway" : "hopToward";
    case "transition":
      if (anim.type === "idle_to_walk" || anim.type === "walk_to_idle") {
        return state.facingRight ? "walkToIdleRight" : "walkToIdleLeft";
      }
      if (anim.type === "walk_to_turn_away") {
        return state.facingRight ? "walkToTurnAwayRight" : "walkToTurnAwayLeft";
      }
      return state.facingRight ? "walkToTurnTowardRight" : "walkToTurnTowardLeft";
  }
}

export function requestBunnyJump(
  state: BunnyState,
  counts: BunnyFrameCounts
): void {
  const anim = state.animation;
  if (anim.kind === "jump" || anim.kind === "hop") {
    return;
  }
  if (anim.kind === "transition" && anim.pendingAction === "jump") {
    return;
  }
  if (anim.kind === "idle") {
    const len = state.facingRight ? counts.walkToIdleRight : counts.walkToIdleLeft;
    state.animation = {
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: Math.max(0, len - 1),
      pendingAction: "jump",
    };
    state.elapsedMs = 0;
    return;
  }
  state.animation = { kind: "jump", frameIdx: 0 };
  state.elapsedMs = 0;
}

function startHop(state: BunnyState, direction: "away" | "toward"): void {
  const anim = state.animation;
  if (anim.kind === "jump" || anim.kind === "hop") {
    return;
  }
  const turnType = direction === "away" ? "walk_to_turn_away" : "walk_to_turn_toward";
  if (anim.kind === "transition") {
    state.animation = {
      ...anim,
      pendingAction: direction === "away" ? "hop_away" : "hop_toward",
    };
    return;
  }
  state.animation = {
    kind: "transition",
    type: turnType,
    frameIdx: 0,
    pendingAction: null,
  };
  state.elapsedMs = 0;
}

function releaseHop(state: BunnyState, horizontalHeld: boolean): void {
  const anim = state.animation;
  if (anim.kind === "transition") {
    if (anim.type === "walk_to_turn_away" || anim.type === "walk_to_turn_toward") {
      state.animation = horizontalHeld
        ? { kind: "walk", frameIdx: 0 }
        : { kind: "idle", frameIdx: 0 };
      state.elapsedMs = 0;
      return;
    }
    if (anim.pendingAction === "hop_away" || anim.pendingAction === "hop_toward") {
      state.animation = { ...anim, pendingAction: null };
    }
    return;
  }
  if (anim.kind !== "hop") {
    return;
  }
  state.animation = horizontalHeld
    ? { kind: "walk", frameIdx: 0 }
    : { kind: "idle", frameIdx: 0 };
  state.elapsedMs = 0;
}

export function applyIntentChange(
  previous: MovementIntent,
  next: MovementIntent,
  state: BunnyState,
  counts: BunnyFrameCounts
): void {
  const horizontalHeld = next.horizontal !== null;

  if (previous.vertical !== next.vertical) {
    if (previous.vertical !== null) {
      releaseHop(state, horizontalHeld);
    }
    if (next.vertical !== null) {
      startHop(state, next.vertical === "up" ? "away" : "toward");
    }
  }

  const anim = state.animation;
  const inAir = anim.kind === "hop" || anim.kind === "jump" || next.vertical !== null;
  if (inAir) {
    if (next.horizontal !== null) {
      state.facingRight = next.horizontal === "right";
    }
    return;
  }

  if (next.horizontal !== null && previous.horizontal !== next.horizontal) {
    const goingRight = next.horizontal === "right";
    state.facingRight = goingRight;
    if (anim.kind === "idle") {
      const len = goingRight ? counts.walkToIdleRight : counts.walkToIdleLeft;
      state.animation = {
        kind: "transition",
        type: "idle_to_walk",
        frameIdx: Math.max(0, len - 1),
        pendingAction: "walk",
      };
      state.elapsedMs = 0;
    } else {
      state.animation = { kind: "walk", frameIdx: 0 };
      state.elapsedMs = 0;
    }
    return;
  }

  if (next.horizontal === null && previous.horizontal !== null) {
    if (anim.kind === "walk") {
      state.animation = {
        kind: "transition",
        type: "walk_to_idle",
        frameIdx: 0,
        pendingAction: null,
      };
      state.elapsedMs = 0;
    } else if (anim.kind === "transition" && anim.type === "idle_to_walk") {
      state.animation = { kind: "idle", frameIdx: 0 };
      state.elapsedMs = 0;
    }
  }
}

function getIntervalMs(
  state: BunnyState,
  intervals: AnimationIntervals,
  running: boolean
): number {
  switch (state.animation.kind) {
    case "idle":
      return intervals.idle;
    case "walk":
      return running ? intervals.walk / RUN_SPEED_MULTIPLIER : intervals.walk;
    case "jump":
      return intervals.jump;
    case "hop":
      return intervals.hop;
    case "transition":
      return intervals.transition;
  }
}

function stepBunnyFrame(
  state: BunnyState,
  counts: BunnyFrameCounts,
  horizontalHeld: boolean
): void {
  const anim = state.animation;
  const len = counts[getBunnyAnimKey(state)];

  switch (anim.kind) {
    case "idle":
    case "walk":
    case "hop":
      anim.frameIdx = (anim.frameIdx + 1) % len;
      return;
    case "jump":
      anim.frameIdx += 1;
      if (anim.frameIdx >= len) {
        state.animation = horizontalHeld
          ? { kind: "walk", frameIdx: 0 }
          : { kind: "idle", frameIdx: 0 };
      }
      return;
    case "transition":
      if (anim.type === "walk_to_idle") {
        anim.frameIdx += 1;
        if (anim.frameIdx >= len) {
          state.animation = { kind: "idle", frameIdx: 0 };
        }
      } else if (anim.type === "idle_to_walk") {
        anim.frameIdx -= 1;
        if (anim.frameIdx < 0) {
          if (anim.pendingAction === "jump") {
            state.animation = { kind: "jump", frameIdx: 0 };
          } else if (anim.pendingAction === "hop_away") {
            state.animation = {
              kind: "transition",
              type: "walk_to_turn_away",
              frameIdx: 0,
              pendingAction: null,
            };
          } else if (anim.pendingAction === "hop_toward") {
            state.animation = {
              kind: "transition",
              type: "walk_to_turn_toward",
              frameIdx: 0,
              pendingAction: null,
            };
          } else {
            state.animation = { kind: "walk", frameIdx: 0 };
          }
        }
      } else {
        anim.frameIdx += 1;
        if (anim.frameIdx >= len) {
          const direction = anim.type === "walk_to_turn_away" ? "away" : "toward";
          state.animation = { kind: "hop", direction, frameIdx: 0 };
        }
      }
  }
}

export function advanceBunnyAnimation(
  state: BunnyState,
  counts: BunnyFrameCounts,
  intervals: AnimationIntervals,
  deltaMs: number,
  intent: MovementIntent
): void {
  state.elapsedMs += deltaMs;
  const horizontalHeld = intent.horizontal !== null;
  let interval = getIntervalMs(state, intervals, intent.running);

  while (state.elapsedMs >= interval) {
    state.elapsedMs -= interval;
    stepBunnyFrame(state, counts, horizontalHeld);
    interval = getIntervalMs(state, intervals, intent.running);
  }
}

export function advanceCamera(
  camera: Camera,
  state: BunnyState,
  intent: MovementIntent,
  deltaSec: number,
  scrollSpeed: number,
  depthSpeed: number,
  depthBounds: DepthBounds
): Camera {
  let nextX = camera.x;
  let nextZ = camera.z;
  const anim = state.animation;

  if (anim.kind === "hop") {
    const delta = anim.direction === "toward" ? -depthSpeed : depthSpeed;
    nextZ = wrapDepth(camera.z + delta * deltaSec, depthBounds.minZ, depthBounds.maxZ);
  }

  const isMoving = anim.kind === "hop" || anim.kind === "walk" || anim.kind === "jump";
  if (isMoving && intent.horizontal !== null) {
    const dir = intent.horizontal === "left" ? -1 : 1;
    const mult = intent.running ? RUN_SPEED_MULTIPLIER : 1;
    nextX = camera.x + scrollSpeed * mult * deltaSec * dir;
  }

  return { x: nextX, z: nextZ };
}

function randomRange(random: () => number, min: number, max: number): number {
  return min + random() * (max - min);
}

type AutopilotWalk = Extract<AutopilotState, { readonly kind: "walk" }>;

function beginWalkLeg(
  facingRight: boolean,
  config: AutorunSettings,
  random: () => number
): AutopilotWalk {
  const remaining = randomRange(random, config.minLeg, config.maxLeg);
  const jumpAt = random() < config.jumpChance ? randomRange(random, 0, remaining) : null;
  return {
    kind: "walk",
    direction: facingRight ? "right" : "left",
    remaining,
    jumpAt,
  };
}

export function stepAutopilot(
  state: AutopilotState,
  deltaSec: number,
  idleSeconds: number,
  facingRight: boolean,
  config: AutorunSettings,
  random: () => number
): {
  readonly state: AutopilotState;
  readonly intent: MovementIntent;
  readonly jump: boolean;
} {
  if (!config.enabled || idleSeconds < config.idleDelay) {
    return { state: DORMANT_AUTOPILOT, intent: NEUTRAL_INTENT, jump: false };
  }

  if (state.kind === "dormant") {
    const next = beginWalkLeg(facingRight, config, random);
    return {
      state: next,
      intent: { horizontal: next.direction, vertical: null, running: false },
      jump: false,
    };
  }

  const remaining = state.remaining - deltaSec;

  if (remaining > 0) {
    if (state.kind === "walk") {
      const firing = state.jumpAt !== null && remaining <= state.jumpAt;
      const next: AutopilotWalk = {
        kind: "walk",
        direction: state.direction,
        remaining,
        jumpAt: firing ? null : state.jumpAt,
      };
      return {
        state: next,
        intent: { horizontal: next.direction, vertical: null, running: false },
        jump: firing,
      };
    }
    return {
      state: { kind: "pause", remaining },
      intent: NEUTRAL_INTENT,
      jump: false,
    };
  }

  if (state.kind === "pause") {
    const next = beginWalkLeg(facingRight, config, random);
    return {
      state: next,
      intent: { horizontal: next.direction, vertical: null, running: false },
      jump: false,
    };
  }

  return {
    state: { kind: "pause", remaining: randomRange(random, config.minPause, config.maxPause) },
    intent: NEUTRAL_INTENT,
    jump: false,
  };
}
