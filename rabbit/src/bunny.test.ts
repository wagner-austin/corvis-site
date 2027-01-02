import { describe, expect, it } from "vitest";
import type { AnimationIntervals, AutorunSettings } from "./config.js";
import {
  DORMANT_AUTOPILOT,
  NEUTRAL_INTENT,
  RUN_SPEED_MULTIPLIER,
  advanceBunnyAnimation,
  advanceCamera,
  applyIntentChange,
  createBunnyState,
  getBunnyAnimKey,
  intentsEqual,
  isNeutralIntent,
  requestBunnyJump,
  stepAutopilot,
  type BunnyFrameCounts,
  type MovementIntent,
} from "./bunny.js";

const COUNTS: BunnyFrameCounts = {
  walkLeft: 4,
  walkRight: 4,
  jumpLeft: 3,
  jumpRight: 3,
  idleLeft: 2,
  idleRight: 2,
  walkToIdleLeft: 2,
  walkToIdleRight: 2,
  walkToTurnAwayLeft: 2,
  walkToTurnAwayRight: 2,
  walkToTurnTowardLeft: 2,
  walkToTurnTowardRight: 2,
  hopAway: 3,
  hopToward: 3,
};

const INTERVALS: AnimationIntervals = {
  walk: 120,
  idle: 500,
  jump: 58,
  transition: 85,
  hop: 150,
};

const AUTORUN: AutorunSettings = {
  enabled: true,
  idleDelay: 1.5,
  minLeg: 3,
  maxLeg: 9,
  minPause: 1,
  maxPause: 3,
  jumpChance: 0.5,
};

const BOUNDS = { minZ: -105, maxZ: 55, range: 160 };

const intent = (
  horizontal: MovementIntent["horizontal"] = null,
  vertical: MovementIntent["vertical"] = null,
  running = false
): MovementIntent => ({ horizontal, vertical, running });

describe("bunny state machine", () => {
  it("checks intent helpers and resolves animation keys in both directions", () => {
    expect(isNeutralIntent(NEUTRAL_INTENT)).toBe(true);
    expect(isNeutralIntent(intent("left"))).toBe(false);
    expect(intentsEqual(intent("left", null, true), intent("left", null, true))).toBe(true);
    expect(intentsEqual(intent("left", null, true), intent("left", null, false))).toBe(false);

    const state = createBunnyState();
    expect(getBunnyAnimKey(state)).toBe("idleLeft");
    state.facingRight = true;
    expect(getBunnyAnimKey(state)).toBe("idleRight");

    state.animation = { kind: "walk", frameIdx: 0 };
    expect(getBunnyAnimKey(state)).toBe("walkRight");
    state.facingRight = false;
    expect(getBunnyAnimKey(state)).toBe("walkLeft");

    state.animation = { kind: "jump", frameIdx: 0 };
    expect(getBunnyAnimKey(state)).toBe("jumpLeft");
    state.facingRight = true;
    expect(getBunnyAnimKey(state)).toBe("jumpRight");

    state.animation = { kind: "hop", direction: "away", frameIdx: 0 };
    expect(getBunnyAnimKey(state)).toBe("hopAway");
    state.animation = { kind: "hop", direction: "toward", frameIdx: 0 };
    expect(getBunnyAnimKey(state)).toBe("hopToward");

    state.animation = { kind: "transition", type: "walk_to_idle", frameIdx: 0, pendingAction: null };
    expect(getBunnyAnimKey(state)).toBe("walkToIdleRight");
    state.facingRight = false;
    expect(getBunnyAnimKey(state)).toBe("walkToIdleLeft");

    state.animation = { kind: "transition", type: "walk_to_turn_away", frameIdx: 0, pendingAction: null };
    expect(getBunnyAnimKey(state)).toBe("walkToTurnAwayLeft");
    state.facingRight = true;
    expect(getBunnyAnimKey(state)).toBe("walkToTurnAwayRight");

    state.animation = { kind: "transition", type: "walk_to_turn_toward", frameIdx: 0, pendingAction: null };
    expect(getBunnyAnimKey(state)).toBe("walkToTurnTowardRight");
    state.facingRight = false;
    expect(getBunnyAnimKey(state)).toBe("walkToTurnTowardLeft");
  });

  it("handles walk start, direction reversal, walk-to-idle, and early cancel", () => {
    const state = createBunnyState();
    applyIntentChange(NEUTRAL_INTENT, intent("right"), state, COUNTS);
    expect(state.facingRight).toBe(true);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: "walk",
    });

    applyIntentChange(intent("right"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });

    applyIntentChange(NEUTRAL_INTENT, intent("left"), state, COUNTS);
    expect(state.facingRight).toBe(false);
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, intent("left"));
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 0 });

    applyIntentChange(intent("left"), intent("right"), state, COUNTS);
    expect(state.facingRight).toBe(true);
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 0 });

    applyIntentChange(intent("right"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "walk_to_idle",
      frameIdx: 0,
      pendingAction: null,
    });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, NEUTRAL_INTENT);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });
  });

  it("handles jump requests from idle, walk, transition, and blocks while jumping or hopping", () => {
    const state = createBunnyState();
    requestBunnyJump(state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: "jump",
    });
    requestBunnyJump(state, COUNTS);
    expect(state.animation.kind).toBe("transition");

    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, NEUTRAL_INTENT);
    expect(state.animation).toEqual({ kind: "jump", frameIdx: 0 });
    requestBunnyJump(state, COUNTS);
    expect(state.animation).toEqual({ kind: "jump", frameIdx: 0 });

    advanceBunnyAnimation(state, COUNTS, INTERVALS, 58 * 3, NEUTRAL_INTENT);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });

    state.facingRight = true;
    requestBunnyJump(state, COUNTS);
    expect(state.animation.kind).toBe("transition");
    state.animation = { kind: "walk", frameIdx: 2 };
    requestBunnyJump(state, COUNTS);
    expect(state.animation).toEqual({ kind: "jump", frameIdx: 0 });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 58 * 3, intent("right"));
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 0 });

    state.animation = { kind: "hop", direction: "away", frameIdx: 0 };
    requestBunnyJump(state, COUNTS);
    expect(state.animation.kind).toBe("hop");
  });

  it("handles vertical hopping, turn transitions, pending hops, and air facing updates", () => {
    const state = createBunnyState();
    applyIntentChange(NEUTRAL_INTENT, intent(null, "up"), state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "walk_to_turn_away",
      frameIdx: 0,
      pendingAction: null,
    });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, intent(null, "up"));
    expect(state.animation).toEqual({ kind: "hop", direction: "away", frameIdx: 0 });

    advanceBunnyAnimation(state, COUNTS, INTERVALS, 150, intent(null, "up"));
    expect(state.animation).toEqual({ kind: "hop", direction: "away", frameIdx: 1 });

    applyIntentChange(intent(null, "up"), intent("right", "up"), state, COUNTS);
    expect(state.facingRight).toBe(true);
    expect(state.animation.kind).toBe("hop");

    applyIntentChange(intent("right", "up"), intent("left", "down"), state, COUNTS);
    expect(state.facingRight).toBe(false);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "walk_to_turn_toward",
      frameIdx: 0,
      pendingAction: null,
    });

    applyIntentChange(intent("left", "down"), intent("left", null), state, COUNTS);
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 0 });

    applyIntentChange(intent("left"), intent(null, "down"), state, COUNTS);
    applyIntentChange(intent(null, "down"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });

    state.animation = { kind: "transition", type: "idle_to_walk", frameIdx: 1, pendingAction: "walk" };
    applyIntentChange(intent("right"), intent("right", "up"), state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: "hop_away",
    });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, intent("right", "up"));
    expect(state.animation).toEqual({
      kind: "transition",
      type: "walk_to_turn_away",
      frameIdx: 0,
      pendingAction: null,
    });

    state.animation = { kind: "transition", type: "idle_to_walk", frameIdx: 1, pendingAction: "walk" };
    applyIntentChange(intent("right"), intent("right", "down"), state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: "hop_toward",
    });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, intent("right", "down"));
    expect(state.animation).toEqual({
      kind: "transition",
      type: "walk_to_turn_toward",
      frameIdx: 0,
      pendingAction: null,
    });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 170, intent("right", "down"));
    expect(state.animation).toEqual({ kind: "hop", direction: "toward", frameIdx: 0 });

    applyIntentChange(intent("right", "down"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });

    state.animation = { kind: "transition", type: "idle_to_walk", frameIdx: 1, pendingAction: "hop_away" };
    applyIntentChange(intent("right", "up"), intent("right", null), state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: null,
    });

    state.animation = { kind: "transition", type: "idle_to_walk", frameIdx: 1, pendingAction: "walk" };
    applyIntentChange(intent("right", "up"), intent("right", null), state, COUNTS);
    expect(state.animation).toEqual({
      kind: "transition",
      type: "idle_to_walk",
      frameIdx: 1,
      pendingAction: "walk",
    });

    state.animation = { kind: "jump", frameIdx: 0 };
    applyIntentChange(NEUTRAL_INTENT, intent(null, "up"), state, COUNTS);
    expect(state.animation.kind).toBe("jump");
    applyIntentChange(intent(null, "up"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation.kind).toBe("jump");

    state.animation = { kind: "idle", frameIdx: 0 };
    applyIntentChange(intent("left"), NEUTRAL_INTENT, state, COUNTS);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 0 });
  });

  it("advances idle, walk, and running walk animations at expected cadences", () => {
    const state = createBunnyState();
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 500, NEUTRAL_INTENT);
    expect(state.animation).toEqual({ kind: "idle", frameIdx: 1 });

    state.animation = { kind: "walk", frameIdx: 0 };
    state.elapsedMs = 0;
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 120, intent("left", null, false));
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 1 });

    state.animation = { kind: "walk", frameIdx: 0 };
    state.elapsedMs = 0;
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 120, intent("left", null, true));
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 1 });
    advanceBunnyAnimation(state, COUNTS, INTERVALS, 20, intent("left", null, true));
    expect(state.animation).toEqual({ kind: "walk", frameIdx: 2 });
  });

  it("moves camera horizontally without resetting depth and hops without jumping sideways", () => {
    const state = createBunnyState();
    const start = { x: 123.5, z: 17.5 };
    expect(advanceCamera(start, state, intent("right"), 1, 90, 30, BOUNDS)).toEqual(start);

    state.animation = { kind: "walk", frameIdx: 0 };
    expect(advanceCamera(start, state, intent("right"), 1, 90, 30, BOUNDS)).toEqual({
      x: 123.5 + 90,
      z: 17.5,
    });
    expect(advanceCamera(start, state, intent("left", null, true), 1, 90, 30, BOUNDS)).toEqual({
      x: 123.5 - 90 * RUN_SPEED_MULTIPLIER,
      z: 17.5,
    });

    state.animation = { kind: "hop", direction: "away", frameIdx: 0 };
    expect(advanceCamera({ x: 123.5, z: 52 }, state, NEUTRAL_INTENT, 1, 90, 30, BOUNDS)).toEqual({
      x: 123.5,
      z: 52 + 30 - 160,
    });

    state.animation = { kind: "hop", direction: "toward", frameIdx: 0 };
    expect(advanceCamera({ x: 123.5, z: 52 }, state, NEUTRAL_INTENT, 1, 90, 30, BOUNDS)).toEqual({
      x: 123.5,
      z: 22,
    });
  });

  it("steps autopilot through dormant, walk with jump, pause, and next leg", () => {
    const fixed = (values: readonly number[]): (() => number) => {
      let idx = 0;
      return (): number => values[idx++] ?? 0.5;
    };

    expect(
      stepAutopilot(DORMANT_AUTOPILOT, 0.1, 10, false, { ...AUTORUN, enabled: false }, fixed([0.5]))
    ).toEqual({ state: DORMANT_AUTOPILOT, intent: NEUTRAL_INTENT, jump: false });

    expect(
      stepAutopilot(DORMANT_AUTOPILOT, 0.1, 1.0, false, AUTORUN, fixed([0.5]))
    ).toEqual({ state: DORMANT_AUTOPILOT, intent: NEUTRAL_INTENT, jump: false });

    const started = stepAutopilot(DORMANT_AUTOPILOT, 0.1, 2.0, true, AUTORUN, fixed([0, 0.2, 0.5]));
    expect(started.state).toEqual({ kind: "walk", direction: "right", remaining: 3, jumpAt: 1.5 });
    expect(started.intent).toEqual(intent("right"));
    expect(started.jump).toBe(false);

    const mid = stepAutopilot(started.state, 1.0, 3.0, true, AUTORUN, fixed([]));
    expect(mid.jump).toBe(false);

    const jumped = stepAutopilot(mid.state, 1.0, 4.0, true, AUTORUN, fixed([]));
    expect(jumped.jump).toBe(true);
    expect(jumped.state).toEqual({ kind: "walk", direction: "right", remaining: 1, jumpAt: null });

    const paused = stepAutopilot(jumped.state, 1.5, 5.5, true, AUTORUN, fixed([0.5]));
    expect(paused.state).toEqual({ kind: "pause", remaining: 2 });
    expect(paused.intent).toEqual(NEUTRAL_INTENT);

    const pausing = stepAutopilot(paused.state, 0.5, 6.0, true, AUTORUN, fixed([]));
    expect(pausing.state).toEqual({ kind: "pause", remaining: 1.5 });

    const resumed = stepAutopilot(pausing.state, 2.0, 8.0, false, AUTORUN, fixed([0.5, 0.9]));
    expect(resumed.state).toEqual({ kind: "walk", direction: "left", remaining: 6, jumpAt: null });
    expect(resumed.intent).toEqual(intent("left"));
  });
});
