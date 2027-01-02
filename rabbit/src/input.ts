import {
  NEUTRAL_INTENT,
  type HorizontalInput,
  type MovementIntent,
  type VerticalInput,
} from "./bunny.js";

export const DOUBLE_TAP_MS = 280;
export const TOUCH_DEADZONE = 20;
export const TOUCH_TAP_MS = 200;
export const TOUCH_TAP_MAX_DIST = 15;
export const TOUCH_DOUBLE_TAP_DIST = 40;

export interface TouchPoint {
  readonly identifier: number;
  readonly clientX: number;
  readonly clientY: number;
}

export interface InputCallbacks {
  readonly onIntent: (intent: MovementIntent) => void;
  readonly onJump: () => void;
  readonly onReset: () => void;
  readonly onActivity: () => void;
}

export interface InputEnv {
  readonly addDocListener: (
    type: string,
    handler: (event: Event) => void,
    options?: AddEventListenerOptions
  ) => void;
  readonly addWindowListener: (type: string, handler: () => void) => void;
  readonly isDocumentHidden: () => boolean;
  readonly now: () => number;
  readonly setTimeoutFn: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimeoutFn: (id: ReturnType<typeof setTimeout>) => void;
}

type AxisBinding =
  | { readonly axis: "horizontal"; readonly value: "left" | "right" }
  | { readonly axis: "vertical"; readonly value: "up" | "down" };

const KEY_BINDINGS: ReadonlyMap<string, AxisBinding> = new Map<string, AxisBinding>([
  ["arrowleft", { axis: "horizontal", value: "left" }],
  ["a", { axis: "horizontal", value: "left" }],
  ["arrowright", { axis: "horizontal", value: "right" }],
  ["d", { axis: "horizontal", value: "right" }],
  ["arrowup", { axis: "vertical", value: "up" }],
  ["w", { axis: "vertical", value: "up" }],
  ["arrowdown", { axis: "vertical", value: "down" }],
  ["s", { axis: "vertical", value: "down" }],
]);

interface Joystick {
  readonly anchorX: number;
  readonly anchorY: number;
  currentX: number;
  currentY: number;
  readonly startTime: number;
  readonly identifier: number;
}

export function touchOffsetToIntent(
  dx: number,
  dy: number,
  running: boolean
): MovementIntent {
  if (Math.hypot(dx, dy) < TOUCH_DEADZONE) {
    return NEUTRAL_INTENT;
  }
  const degrees = ((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 360;
  let horizontal: HorizontalInput = null;
  let vertical: VerticalInput = null;

  if (degrees >= 292.5 || degrees < 67.5) {
    horizontal = "right";
  } else if (degrees >= 112.5 && degrees < 247.5) {
    horizontal = "left";
  }

  if (degrees >= 22.5 && degrees < 157.5) {
    vertical = "up";
  } else if (degrees >= 202.5 && degrees < 337.5) {
    vertical = "down";
  }

  return { horizontal, vertical, running: running && horizontal !== null };
}

export function setupInput(callbacks: InputCallbacks, env: InputEnv): void {
  let keyH: HorizontalInput = null;
  let keyV: VerticalInput = null;
  let keyRunning = false;
  let lastKeyPress: { readonly direction: "left" | "right"; readonly time: number } | null = null;

  let joystick: Joystick | null = null;
  let touchRunning = false;
  let lastTouchIntent: MovementIntent = NEUTRAL_INTENT;
  let lastTap: { readonly time: number; readonly x: number; readonly y: number } | null = null;
  let pendingJump: ReturnType<typeof setTimeout> | null = null;

  const clearPendingJump = (): void => {
    if (pendingJump !== null) {
      env.clearTimeoutFn(pendingJump);
      pendingJump = null;
    }
  };

  const emitKeyIntent = (): void => {
    callbacks.onIntent({
      horizontal: keyH,
      vertical: keyV,
      running: keyRunning && keyH !== null,
    });
  };

  const releaseAll = (): void => {
    const hadActive = keyH !== null || keyV !== null || joystick !== null;
    keyH = null;
    keyV = null;
    keyRunning = false;
    lastKeyPress = null;
    joystick = null;
    touchRunning = false;
    lastTouchIntent = NEUTRAL_INTENT;
    lastTap = null;
    clearPendingJump();
    if (hadActive) {
      callbacks.onActivity();
      callbacks.onIntent(NEUTRAL_INTENT);
    }
  };

  env.addDocListener("keydown", (raw: Event): void => {
    const event = raw as KeyboardEvent;
    callbacks.onActivity();
    if (event.repeat) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === " ") {
      callbacks.onJump();
      event.preventDefault();
      return;
    }
    if (key === "r") {
      callbacks.onReset();
      return;
    }
    const binding = KEY_BINDINGS.get(key);
    if (binding === undefined) {
      return;
    }
    if (binding.axis === "horizontal") {
      if (keyH !== binding.value) {
        const elapsed = lastKeyPress !== null ? event.timeStamp - lastKeyPress.time : Infinity;
        keyRunning =
          keyH === null &&
          lastKeyPress?.direction === binding.value &&
          elapsed >= 0 &&
          elapsed <= DOUBLE_TAP_MS;
        lastKeyPress = { direction: binding.value, time: event.timeStamp };
      }
      keyH = binding.value;
    } else {
      keyV = binding.value;
    }
    emitKeyIntent();
  });

  env.addDocListener("keyup", (raw: Event): void => {
    const event = raw as KeyboardEvent;
    const binding = KEY_BINDINGS.get(event.key.toLowerCase());
    if (binding === undefined) {
      return;
    }
    if (binding.axis === "horizontal") {
      if (keyH !== binding.value) {
        return;
      }
      keyH = null;
      keyRunning = false;
    } else {
      if (keyV !== binding.value) {
        return;
      }
      keyV = null;
    }
    callbacks.onActivity();
    emitKeyIntent();
  });

  env.addWindowListener("blur", releaseAll);
  env.addDocListener("visibilitychange", (): void => {
    if (env.isDocumentHidden()) {
      releaseAll();
    }
  });

  env.addDocListener(
    "touchstart",
    (raw: Event): void => {
      if (joystick !== null) {
        return;
      }
      const touches = Array.from((raw as TouchEvent).touches);
      const first = touches[0];
      if (first === undefined) {
        return;
      }
      const now = env.now();
      touchRunning =
        lastTap !== null &&
        now >= lastTap.time &&
        now - lastTap.time <= DOUBLE_TAP_MS &&
        Math.hypot(first.clientX - lastTap.x, first.clientY - lastTap.y) <= TOUCH_DOUBLE_TAP_DIST;
      if (touchRunning) {
        clearPendingJump();
        lastTap = null;
      }
      joystick = {
        anchorX: first.clientX,
        anchorY: first.clientY,
        currentX: first.clientX,
        currentY: first.clientY,
        startTime: now,
        identifier: first.identifier,
      };
    },
    { passive: true }
  );

  env.addDocListener(
    "touchmove",
    (raw: Event): void => {
      if (joystick === null) {
        return;
      }
      const event = raw as TouchEvent;
      const match = Array.from(event.touches).find(
        (t) => t.identifier === joystick?.identifier
      );
      if (match === undefined) {
        return;
      }
      event.preventDefault();
      joystick.currentX = match.clientX;
      joystick.currentY = match.clientY;
      const next = touchOffsetToIntent(
        joystick.currentX - joystick.anchorX,
        joystick.currentY - joystick.anchorY,
        touchRunning
      );
      if (
        next.horizontal !== lastTouchIntent.horizontal ||
        next.vertical !== lastTouchIntent.vertical ||
        next.running !== lastTouchIntent.running
      ) {
        lastTouchIntent = next;
        callbacks.onActivity();
        callbacks.onIntent(next);
      }
    },
    { passive: false }
  );

  env.addDocListener(
    "touchend",
    (raw: Event): void => {
      if (joystick === null) {
        return;
      }
      const touches = Array.from((raw as TouchEvent).touches);
      if (touches.some((t) => t.identifier === joystick?.identifier)) {
        return;
      }
      const now = env.now();
      const finished = joystick;
      const wasRunning = touchRunning;
      joystick = null;
      touchRunning = false;
      lastTouchIntent = NEUTRAL_INTENT;
      callbacks.onActivity();
      callbacks.onIntent(NEUTRAL_INTENT);

      const duration = now - finished.startTime;
      const distance = Math.hypot(
        finished.currentX - finished.anchorX,
        finished.currentY - finished.anchorY
      );
      if (!wasRunning && duration < TOUCH_TAP_MS && distance < TOUCH_TAP_MAX_DIST) {
        lastTap = { time: now, x: finished.anchorX, y: finished.anchorY };
        pendingJump = env.setTimeoutFn(() => {
          pendingJump = null;
          lastTap = null;
          callbacks.onActivity();
          callbacks.onJump();
        }, DOUBLE_TAP_MS);
      }
    },
    { passive: true }
  );

  env.addDocListener(
    "touchcancel",
    (): void => {
      clearPendingJump();
      lastTap = null;
      joystick = null;
      touchRunning = false;
      lastTouchIntent = NEUTRAL_INTENT;
      callbacks.onIntent(NEUTRAL_INTENT);
    },
    { passive: true }
  );
}
