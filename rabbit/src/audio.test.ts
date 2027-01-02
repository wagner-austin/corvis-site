import { describe, expect, it, vi } from "vitest";
import { setupAudio, type AudioElementLike, type AudioEnv } from "./audio.js";

function createAudioHarness(playImpl: () => Promise<void>): {
  created: { src: string; el: AudioElementLike }[];
  listeners: Map<string, Set<() => void>>;
  trigger: (type: string) => void;
  env: AudioEnv;
} {
  const created: { src: string; el: AudioElementLike }[] = [];
  const listeners = new Map<string, Set<() => void>>();

  const env: AudioEnv = {
    createAudio: (src) => {
      const el: AudioElementLike = {
        loop: false,
        volume: 1,
        play: vi.fn(playImpl),
      };
      created.push({ src, el });
      return el;
    },
    addListener: (type, handler) => {
      const set = listeners.get(type) ?? new Set<() => void>();
      set.add(handler);
      listeners.set(type, set);
    },
    removeListener: (type, handler) => {
      listeners.get(type)?.delete(handler);
    },
  };

  return {
    created,
    listeners,
    trigger: (type): void => {
      for (const fn of [...(listeners.get(type) ?? [])]) {
        fn();
      }
    },
    env,
  };
}

describe("audio", () => {
  it("does nothing when audio is disabled", () => {
    const h = createAudioHarness(() => Promise.resolve());
    const cleanup = setupAudio({ enabled: false, volume: 0.5, src: "audio/lofi.mp3" }, h.env);
    expect(h.listeners.size).toBe(0);
    cleanup();
  });

  it("lazily creates looping audio on first gesture and removes listeners after playback starts", async () => {
    const resolver: { done: (() => void) | null } = { done: null };
    const h = createAudioHarness(
      () =>
        new Promise<void>((resolve) => {
          resolver.done = resolve;
        })
    );

    setupAudio({ enabled: true, volume: 0.5, src: "audio/lofi.mp3" }, h.env);
    expect(h.created).toHaveLength(0);
    expect(h.listeners.get("keydown")?.size).toBe(1);

    h.trigger("keydown");
    h.trigger("click");
    expect(h.created).toHaveLength(1);
    expect(h.created[0]?.src).toBe("audio/lofi.mp3");
    expect(h.created[0]?.el.loop).toBe(true);
    expect(h.created[0]?.el.volume).toBe(0.5);
    expect(h.created[0]?.el.play).toHaveBeenCalledTimes(1);

    resolver.done?.();
    await Promise.resolve();
    expect(h.listeners.get("keydown")?.size).toBe(0);
    expect(h.listeners.get("click")?.size).toBe(0);
  });

  it("retries on a later gesture if autoplay rejects and supports manual cleanup", async () => {
    let fail = true;
    const h = createAudioHarness(() =>
      fail ? Promise.reject(new Error("blocked")) : Promise.resolve()
    );

    const cleanup = setupAudio({ enabled: true, volume: 0.4, src: "audio/lofi.mp3" }, h.env);
    h.trigger("touchstart");
    await Promise.resolve();
    await Promise.resolve();
    expect(h.listeners.get("touchstart")?.size).toBe(1);

    fail = false;
    h.trigger("touchend");
    await Promise.resolve();
    await Promise.resolve();
    expect(h.created).toHaveLength(1);
    expect(h.created[0]?.el.play).toHaveBeenCalledTimes(2);
    expect(h.listeners.get("touchend")?.size).toBe(0);
    cleanup();
  });
});
