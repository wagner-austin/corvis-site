import { Application, Ticker } from "pixi.js";
import { prepareScene } from "./prepare-scene.js";
import { SCENE_CONFIG } from "./scene-config.js";
import {
  bootstrap,
  createBrowserAudioEnv,
  createBrowserInputEnv,
  createFrameImporter,
  createPixiHost,
  observeVisibility,
} from "./runtime.js";
import {
  createCanvasTexture,
  measureCharCell,
  mountScene,
} from "./scene.js";

const RABBIT_SCENE = prepareScene(SCENE_CONFIG);

const CACHE_VERSION = Date.now();

async function start(): Promise<void> {
  const cell = measureCharCell(document);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: 0x0a0a0a,
    backgroundAlpha: 1,
    resolution: dpr,
    autoDensity: true,
    antialias: false,
    autoStart: false,
    failIfMajorPerformanceCaveat: true,
  });
  const ticker = new Ticker();
  document.body.appendChild(app.canvas);

  observeVisibility(app.canvas, window.frameElement, window, ticker);

  const importFrames = createFrameImporter(
    document.baseURI,
    CACHE_VERSION,
    (url: string): Promise<unknown> => import(url)
  );

  await mountScene(RABBIT_SCENE, {
    app: createPixiHost(app, ticker, () => performance.now()),
    dpr,
    cell,
    createCanvas: () => document.createElement("canvas"),
    createTexture: createCanvasTexture,
    importFrames,
    inputEnv: createBrowserInputEnv(document, window),
    audioEnv: createBrowserAudioEnv(document, (url) => new Audio(url)),
    random: () => Math.random(),
  });
}

function isTestEnvironment(): boolean {
  const meta = import.meta as { env?: { MODE?: string } };
  return meta.env?.MODE === "test";
}

if (!isTestEnvironment() && typeof document !== "undefined") {
  bootstrap(document, start, (error: unknown) => {
    console.error("Failed to initialize:", error);
  });
}
