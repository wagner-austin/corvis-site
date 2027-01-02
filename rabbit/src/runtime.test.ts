import { Container } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import {
  bootstrap,
  createBrowserAudioEnv,
  createBrowserInputEnv,
  createFrameImporter,
  createPixiHost,
  createRenderGate,
  observeVisibility,
  type VisibilityObserverLike,
} from "./runtime.js";

describe("runtime", () => {
  it("appends cache-busting query string and caches repeat sprite loads", async () => {
    const importer = vi.fn(
      (_url: string): Promise<unknown> => Promise.resolve({ frames: ["A"] })
    );
    const loadFrames = createFrameImporter(
      "https://example.test/rabbit/",
      424242,
      importer
    );

    const first = await loadFrames("dist/sprites/grass/w160.js");
    const second = await loadFrames("dist/sprites/grass/w160.js");
    expect(first).toEqual(["A"]);
    expect(second).toEqual(["A"]);
    expect(importer).toHaveBeenCalledTimes(1);
    expect(importer).toHaveBeenCalledWith(
      "https://example.test/rabbit/dist/sprites/grass/w160.js?v=424242"
    );

    const nextBuild = createFrameImporter(
      "https://example.test/rabbit/",
      999999,
      importer
    );
    await nextBuild("dist/sprites/grass/w160.js");
    expect(importer).toHaveBeenCalledWith(
      "https://example.test/rabbit/dist/sprites/grass/w160.js?v=999999"
    );
  });

  it("starts on interactive readyState or waits for DOMContentLoaded when loading", async () => {
    const startImmediate = vi.fn(() => Promise.resolve());
    const addListenerImmediate = vi.fn();
    bootstrap(
      { readyState: "interactive", addEventListener: addListenerImmediate },
      startImmediate,
      vi.fn()
    );
    expect(startImmediate).toHaveBeenCalledTimes(1);
    expect(addListenerImmediate).not.toHaveBeenCalled();

    const listeners = new Map<string, () => void>();
    const failure = new Error("boom");
    const startDeferred = vi.fn(() => Promise.reject(failure));
    const onError = vi.fn();
    bootstrap(
      {
        readyState: "loading",
        addEventListener: (type: string, handler: EventListenerOrEventListenerObject): void => {
          if (typeof handler === "function") {
            listeners.set(type, () => {
              handler(new Event(type));
            });
          }
        },
      },
      startDeferred,
      onError
    );
    expect(startDeferred).not.toHaveBeenCalled();
    expect(listeners.has("DOMContentLoaded")).toBe(true);
    expect(listeners.has("load")).toBe(false);
    listeners.get("DOMContentLoaded")?.();
    await Promise.resolve();
    expect(startDeferred).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("stops and starts the ticker as frame visibility changes", () => {
    const canvas = document.createElement("canvas");
    const observed: Element[] = [];
    const callbacks: ((entries: readonly { readonly isIntersecting: boolean }[]) => void)[] = [];

    class FakeObserver implements VisibilityObserverLike {
      constructor(
        cb: (entries: readonly { readonly isIntersecting: boolean }[]) => void
      ) {
        callbacks.push(cb);
      }
      observe(target: Element): void {
        observed.push(target);
      }
    }

    const ticker = { start: vi.fn(), stop: vi.fn() };
    observeVisibility(
      canvas,
      null,
      { IntersectionObserver: FakeObserver },
      ticker
    );
    expect(observed).toEqual([canvas]);

    callbacks[0]?.([{ isIntersecting: false }]);
    expect(ticker.stop).toHaveBeenCalledTimes(1);
    expect(ticker.start).toHaveBeenCalledTimes(0);
    expect(canvas.dataset.visible).toBe("false");

    callbacks[0]?.([{ isIntersecting: true }]);
    expect(ticker.start).toHaveBeenCalledTimes(1);
    expect(canvas.dataset.visible).toBe("true");

    const iframe = document.createElement("iframe");
    Object.defineProperty(window, "IntersectionObserver", {
      configurable: true,
      value: FakeObserver,
    });
    observeVisibility(canvas, iframe, {}, ticker);
    expect(observed[1]).toBe(iframe);

    observeVisibility(canvas, null, {}, ticker);
  });

  it("bridges browser document/window events, hidden state, timers, and audio URLs", () => {
    const env = createBrowserInputEnv(document, window);
    const seenDoc = vi.fn();
    const seenWin = vi.fn();
    env.addDocListener("keydown", seenDoc);
    env.addWindowListener("blur", seenWin);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    window.dispatchEvent(new Event("blur"));
    expect(seenDoc).toHaveBeenCalledTimes(1);
    expect(seenWin).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    expect(env.isDocumentHidden()).toBe(true);
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    expect(env.isDocumentHidden()).toBe(false);

    expect(env.now()).toBeGreaterThan(0);
    const id = env.setTimeoutFn(() => undefined, 5000);
    env.clearTimeoutFn(id);

    const created: string[] = [];
    const audioEnv = createBrowserAudioEnv(document, (url) => {
      created.push(url);
      return { loop: false, volume: 1, play: (): Promise<void> => Promise.resolve() };
    });
    audioEnv.createAudio("audio/lofi.mp3");
    expect(created[0]).toContain("audio/lofi.mp3");

    const gesture = vi.fn();
    audioEnv.addListener("click", gesture);
    document.dispatchEvent(new Event("click"));
    expect(gesture).toHaveBeenCalledTimes(1);
    audioEnv.removeListener("click", gesture);
    document.dispatchEvent(new Event("click"));
    expect(gesture).toHaveBeenCalledTimes(1);
  });

  it("paces renders through createPixiHost only after slow software frames", () => {
    let clock = 100;
    const gate = createRenderGate(() => clock);
    const draw = vi.fn();

    gate.onTick();
    expect(gate.tryRender(draw)).toBe(true);
    clock = 116;
    gate.onTick();
    expect(gate.tryRender(draw)).toBe(true);
    clock = 316;
    gate.onTick();
    expect(gate.tryRender(draw)).toBe(false);
    clock = 716;
    expect(gate.tryRender(draw)).toBe(true);

    let hostClock = 0;
    const appRender = vi.fn();
    const tickHandlers: ((t: { readonly deltaMS: number }) => void)[] = [];
    const tickerStart = vi.fn();
    const host = createPixiHost(
      {
        stage: new Container(),
        screen: { width: 600, height: 300 },
        canvas: document.createElement("canvas"),
        render: appRender,
      },
      {
        start: tickerStart,
        stop: vi.fn(),
        add: (fn): void => {
          tickHandlers.push(fn);
        },
      },
      () => hostClock
    );

    const seenDeltas: number[] = [];
    host.addTick((ms) => {
      seenDeltas.push(ms);
    });
    expect(tickerStart).toHaveBeenCalledTimes(1);
    expect(host.render()).toBe(true);
    expect(appRender).toHaveBeenCalledTimes(1);

    hostClock = 200;
    tickHandlers[0]?.({ deltaMS: 200 });
    expect(seenDeltas).toEqual([200]);
    expect(host.render()).toBe(false);
    expect(appRender).toHaveBeenCalledTimes(1);

    hostClock = 700;
    expect(host.render()).toBe(true);
    expect(appRender).toHaveBeenCalledTimes(2);
  });
});
