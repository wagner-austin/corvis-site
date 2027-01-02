import { describe, expect, it, vi } from "vitest";
import { NEUTRAL_INTENT, type MovementIntent } from "./bunny.js";
import {
  DOUBLE_TAP_MS,
  setupInput,
  touchOffsetToIntent,
  type InputCallbacks,
  type InputEnv,
  type TouchPoint,
} from "./input.js";

function createHarness(): {
  callbacks: InputCallbacks & {
    intents: MovementIntent[];
    jumps: number;
    resets: number;
    activities: number;
  };
  dispatchDoc: (type: string, event: Event) => void;
  dispatchWindow: (type: string) => void;
  setHidden: (v: boolean) => void;
  setNow: (v: number) => void;
  flushTimer: () => void;
  pendingTimers: () => number;
} {
  const docListeners = new Map<string, ((event: Event) => void)[]>();
  const winListeners = new Map<string, (() => void)[]>();
  const timers = new Map<number, () => void>();
  let nextTimerId = 1;
  let hidden = false;
  let now = 1000;

  const callbacks = {
    intents: [] as MovementIntent[],
    jumps: 0,
    resets: 0,
    activities: 0,
    onIntent: (intent: MovementIntent): void => {
      callbacks.intents.push(intent);
    },
    onJump: (): void => {
      callbacks.jumps += 1;
    },
    onReset: (): void => {
      callbacks.resets += 1;
    },
    onActivity: (): void => {
      callbacks.activities += 1;
    },
  };

  const env: InputEnv = {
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
    isDocumentHidden: () => hidden,
    now: () => now,
    setTimeoutFn: (fn) => {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeoutFn: (id) => {
      timers.delete(id as unknown as number);
    },
  };

  setupInput(callbacks, env);

  return {
    callbacks,
    dispatchDoc: (type, event): void => {
      for (const fn of docListeners.get(type) ?? []) {
        fn(event);
      }
    },
    dispatchWindow: (type): void => {
      for (const fn of winListeners.get(type) ?? []) {
        fn();
      }
    },
    setHidden: (v): void => {
      hidden = v;
    },
    setNow: (v): void => {
      now = v;
    },
    flushTimer: (): void => {
      for (const [id, fn] of [...timers.entries()]) {
        timers.delete(id);
        fn();
      }
    },
    pendingTimers: (): number => timers.size,
  };
}

function keyEvent(
  type: "keydown" | "keyup",
  key: string,
  options: { repeat?: boolean; timeStamp?: number } = {}
): KeyboardEvent {
  const ev = new KeyboardEvent(type, { key, repeat: options.repeat ?? false, cancelable: true });
  if (options.timeStamp !== undefined) {
    Object.defineProperty(ev, "timeStamp", { value: options.timeStamp });
  }
  return ev;
}

function touchEvent(touches: readonly TouchPoint[]): Event {
  const ev = new Event("touch", { cancelable: true });
  Object.defineProperty(ev, "touches", { value: touches });
  return ev;
}

describe("input", () => {
  it("maps touch offsets across deadzone and all eight directions", () => {
    expect(touchOffsetToIntent(5, 5, true)).toEqual(NEUTRAL_INTENT);
    expect(touchOffsetToIntent(30, 0, false)).toEqual({ horizontal: "right", vertical: null, running: false });
    expect(touchOffsetToIntent(30, 0, true)).toEqual({ horizontal: "right", vertical: null, running: true });
    expect(touchOffsetToIntent(30, -30, false)).toEqual({ horizontal: "right", vertical: "up", running: false });
    expect(touchOffsetToIntent(0, -30, true)).toEqual({ horizontal: null, vertical: "up", running: false });
    expect(touchOffsetToIntent(-30, -30, false)).toEqual({ horizontal: "left", vertical: "up", running: false });
    expect(touchOffsetToIntent(-30, 0, false)).toEqual({ horizontal: "left", vertical: null, running: false });
    expect(touchOffsetToIntent(-30, 30, false)).toEqual({ horizontal: "left", vertical: "down", running: false });
    expect(touchOffsetToIntent(0, 30, false)).toEqual({ horizontal: null, vertical: "down", running: false });
    expect(touchOffsetToIntent(30, 30, false)).toEqual({ horizontal: "right", vertical: "down", running: false });
  });

  it("handles keyboard arrows, WASD, double-tap running, jump, reset, and repeat", () => {
    const h = createHarness();

    h.dispatchDoc("keydown", keyEvent("keydown", "ArrowRight", { timeStamp: 100 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });
    const activitiesBeforeRepeat = h.callbacks.activities;

    h.dispatchDoc("keydown", keyEvent("keydown", "ArrowRight", { repeat: true, timeStamp: 120 }));
    expect(h.callbacks.intents).toHaveLength(1);
    expect(h.callbacks.activities).toBe(activitiesBeforeRepeat + 1);

    h.dispatchDoc("keydown", keyEvent("keydown", "d", { timeStamp: 150 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });

    h.dispatchDoc("keyup", keyEvent("keyup", "ArrowLeft"));
    expect(h.callbacks.intents).toHaveLength(2);

    h.dispatchDoc("keyup", keyEvent("keyup", "ArrowRight"));
    expect(h.callbacks.intents.at(-1)).toEqual(NEUTRAL_INTENT);

    h.dispatchDoc("keydown", keyEvent("keydown", "ArrowRight", { timeStamp: 200 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: true });

    h.dispatchDoc("keydown", keyEvent("keydown", "w", { timeStamp: 250 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: "up", running: true });

    h.dispatchDoc("keyup", keyEvent("keyup", "s"));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: "up", running: true });

    h.dispatchDoc("keyup", keyEvent("keyup", "w"));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: true });

    const space = keyEvent("keydown", " ");
    const prevent = vi.spyOn(space, "preventDefault");
    h.dispatchDoc("keydown", space);
    expect(h.callbacks.jumps).toBe(1);
    expect(prevent).toHaveBeenCalledTimes(1);

    const intentsBeforeReset = h.callbacks.intents.length;
    h.dispatchDoc("keydown", keyEvent("keydown", "R"));
    expect(h.callbacks.resets).toBe(1);
    expect(h.callbacks.intents).toHaveLength(intentsBeforeReset);

    const activitiesBeforeUnbound = h.callbacks.activities;
    h.dispatchDoc("keydown", keyEvent("keydown", "x"));
    expect(h.callbacks.activities).toBe(activitiesBeforeUnbound + 1);
    h.dispatchDoc("keyup", keyEvent("keyup", "x"));
    expect(h.callbacks.resets).toBe(1);
  });

  it("releases held keys and touch state on window blur and hidden visibilitychange", () => {
    const h = createHarness();

    h.dispatchWindow("blur");
    expect(h.callbacks.intents).toHaveLength(0);

    h.dispatchDoc("keydown", keyEvent("keydown", "ArrowRight", { timeStamp: 100 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });

    h.dispatchWindow("blur");
    expect(h.callbacks.intents.at(-1)).toEqual(NEUTRAL_INTENT);

    h.dispatchDoc("keydown", keyEvent("keydown", "ArrowRight", { timeStamp: 150 }));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });

    h.setHidden(false);
    h.dispatchDoc("visibilitychange", new Event("visibilitychange"));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });

    h.setHidden(true);
    h.dispatchDoc("visibilitychange", new Event("visibilitychange"));
    expect(h.callbacks.intents.at(-1)).toEqual(NEUTRAL_INTENT);
  });

  it("handles touch drag, single-tap jump, double-tap run, and touchcancel", () => {
    const h = createHarness();

    h.dispatchDoc("touchstart", touchEvent([]));
    h.dispatchDoc("touchmove", touchEvent([{ identifier: 1, clientX: 50, clientY: 50 }]));
    h.dispatchDoc("touchend", touchEvent([]));
    expect(h.callbacks.intents).toHaveLength(0);

    h.setNow(1000);
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 1, clientX: 100, clientY: 100 }]));
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 2, clientX: 120, clientY: 100 }]));

    const wrongMove = touchEvent([{ identifier: 2, clientX: 200, clientY: 100 }]);
    h.dispatchDoc("touchmove", wrongMove);
    expect(h.callbacks.intents).toHaveLength(0);

    const move = touchEvent([{ identifier: 1, clientX: 140, clientY: 100 }]);
    const prevent = vi.spyOn(move, "preventDefault");
    h.dispatchDoc("touchmove", move);
    expect(prevent).toHaveBeenCalledTimes(1);
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: false });

    h.dispatchDoc("touchmove", touchEvent([{ identifier: 1, clientX: 145, clientY: 100 }]));
    expect(h.callbacks.intents).toHaveLength(1);

    h.dispatchDoc("touchend", touchEvent([{ identifier: 1, clientX: 145, clientY: 100 }]));
    expect(h.callbacks.intents).toHaveLength(1);

    h.setNow(1100);
    h.dispatchDoc("touchend", touchEvent([]));
    expect(h.callbacks.intents.at(-1)).toEqual(NEUTRAL_INTENT);
    expect(h.pendingTimers()).toBe(0);

    h.setNow(2000);
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 3, clientX: 50, clientY: 50 }]));
    h.setNow(2050);
    h.dispatchDoc("touchend", touchEvent([]));
    expect(h.pendingTimers()).toBe(1);
    h.flushTimer();
    expect(h.callbacks.jumps).toBe(1);

    h.setNow(3000);
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 4, clientX: 50, clientY: 50 }]));
    h.setNow(3050);
    h.dispatchDoc("touchend", touchEvent([]));
    expect(h.pendingTimers()).toBe(1);

    h.setNow(3050 + DOUBLE_TAP_MS - 50);
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 5, clientX: 55, clientY: 52 }]));
    expect(h.pendingTimers()).toBe(0);
    h.dispatchDoc("touchmove", touchEvent([{ identifier: 5, clientX: 100, clientY: 52 }]));
    expect(h.callbacks.intents.at(-1)).toEqual({ horizontal: "right", vertical: null, running: true });

    h.dispatchDoc("touchcancel", new Event("touchcancel"));
    expect(h.callbacks.intents.at(-1)).toEqual(NEUTRAL_INTENT);

    h.setNow(4000);
    h.dispatchDoc("touchstart", touchEvent([{ identifier: 6, clientX: 10, clientY: 10 }]));
    h.setNow(4050);
    h.dispatchDoc("touchend", touchEvent([]));
    expect(h.pendingTimers()).toBe(1);
    h.dispatchDoc("touchcancel", new Event("touchcancel"));
    expect(h.pendingTimers()).toBe(0);
  });
});
