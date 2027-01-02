import type { Container } from "pixi.js";
import type { AudioElementLike, AudioEnv } from "./audio.js";
import type { InputEnv } from "./input.js";
import { validateSpriteFrames, type PixiHost } from "./scene.js";

export interface VisibilityObserverLike {
  observe: (target: Element) => void;
}

export type VisibilityObserverCtor = new (
  callback: (entries: readonly { readonly isIntersecting: boolean }[]) => void
) => VisibilityObserverLike;

export interface TickerLike {
  readonly start: () => void;
  readonly stop: () => void;
  readonly add: (fn: (tick: { readonly deltaMS: number }) => void) => unknown;
}

export interface PixiAppLike {
  readonly stage: Container;
  readonly screen: { readonly width: number; readonly height: number };
  readonly canvas: HTMLCanvasElement;
  readonly render: () => void;
}

export function createFrameImporter(
  baseURI: string,
  cacheVersion: number,
  importModule: (url: string) => Promise<unknown>
): (path: string) => Promise<readonly string[]> {
  const cache = new Map<string, Promise<readonly string[]>>();
  return (path: string): Promise<readonly string[]> => {
    const cached = cache.get(path);
    if (cached !== undefined) {
      return cached;
    }
    const url = new URL(`${path}?v=${String(cacheVersion)}`, baseURI).href;
    const promise = importModule(url).then((mod: unknown) =>
      validateSpriteFrames(mod, path)
    );
    cache.set(path, promise);
    return promise;
  };
}

export function bootstrap(
  doc: Pick<Document, "readyState" | "addEventListener">,
  start: () => Promise<void>,
  onError: (error: unknown) => void
): void {
  const run = (): void => {
    start().catch(onError);
  };
  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", run);
    return;
  }
  run();
}

export function observeVisibility(
  canvas: HTMLElement,
  frameElement: Element | null,
  fallbackWindow: { readonly IntersectionObserver?: VisibilityObserverCtor },
  ticker: Pick<TickerLike, "start" | "stop">
): void {
  const ownerWindow = frameElement?.ownerDocument.defaultView as
    | { readonly IntersectionObserver?: VisibilityObserverCtor }
    | null
    | undefined;
  const hostWindow = ownerWindow ?? fallbackWindow;
  const Observer = hostWindow.IntersectionObserver;
  if (Observer === undefined) {
    return;
  }
  const observer = new Observer((entries) => {
    const visible = entries.some((entry) => entry.isIntersecting);
    canvas.dataset.visible = visible ? "true" : "false";
    if (visible) {
      ticker.start();
    } else {
      ticker.stop();
    }
  });
  observer.observe(frameElement ?? canvas);
}

export function createBrowserInputEnv(doc: Document, win: Window): InputEnv {
  return {
    addDocListener: (type, handler, options): void => {
      doc.addEventListener(type, handler, options);
    },
    addWindowListener: (type, handler): void => {
      win.addEventListener(type, handler);
    },
    isDocumentHidden: (): boolean => doc.hidden,
    now: (): number => Date.now(),
    setTimeoutFn: (fn, ms): ReturnType<typeof setTimeout> => setTimeout(fn, ms),
    clearTimeoutFn: (id): void => {
      clearTimeout(id);
    },
  };
}

export interface RenderGate {
  readonly tryRender: (render: () => void) => boolean;
  readonly onTick: () => void;
}

export function createRenderGate(now: () => number): RenderGate {
  let renderStart = 0;
  let renderPending = false;
  let nextRenderAt = 0;

  return {
    tryRender: (render): boolean => {
      const current = now();
      if (current < nextRenderAt) {
        return false;
      }
      renderStart = current;
      renderPending = true;
      render();
      return true;
    },
    onTick: (): void => {
      if (!renderPending) {
        return;
      }
      renderPending = false;
      const frameMs = now() - renderStart;
      if (frameMs > 80) {
        nextRenderAt = now() + Math.min(frameMs * 2, 800);
      }
    },
  };
}

export function createPixiHost(
  app: PixiAppLike,
  ticker: TickerLike,
  now: () => number
): PixiHost {
  const renderGate = createRenderGate(now);
  return {
    stage: app.stage,
    screen: app.screen,
    canvas: app.canvas,
    render: (): boolean =>
      renderGate.tryRender(() => {
        app.render();
      }),
    addTick: (fn: (deltaMs: number) => void): void => {
      ticker.add((t) => {
        renderGate.onTick();
        fn(t.deltaMS);
      });
      ticker.start();
    },
  };
}

export function createBrowserAudioEnv(
  doc: Document,
  createAudio: (url: string) => AudioElementLike
): AudioEnv {
  return {
    createAudio: (src): AudioElementLike => createAudio(new URL(src, doc.baseURI).href),
    addListener: (type, handler): void => {
      doc.addEventListener(type, handler);
    },
    removeListener: (type, handler): void => {
      doc.removeEventListener(type, handler);
    },
  };
}
