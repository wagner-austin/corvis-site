import type { AudioSettings } from "./config.js";

export interface AudioElementLike {
  loop: boolean;
  volume: number;
  play: () => Promise<void>;
}

export interface AudioEnv {
  readonly createAudio: (src: string) => AudioElementLike;
  readonly addListener: (type: string, handler: () => void) => void;
  readonly removeListener: (type: string, handler: () => void) => void;
}

const GESTURE_EVENTS = ["click", "touchstart", "touchend", "keydown"] as const;

export function setupAudio(config: AudioSettings, env: AudioEnv): () => void {
  if (!config.enabled) {
    return (): void => undefined;
  }

  let audio: AudioElementLike | null = null;
  let playing = false;

  const cleanup = (): void => {
    for (const type of GESTURE_EVENTS) {
      env.removeListener(type, onGesture);
    }
  };

  const onGesture = (): void => {
    if (playing) {
      return;
    }
    if (audio === null) {
      audio = env.createAudio(config.src);
      audio.loop = true;
      audio.volume = config.volume;
    }
    playing = true;
    void audio.play().then(
      () => {
        cleanup();
      },
      () => {
        playing = false;
      }
    );
  };

  for (const type of GESTURE_EVENTS) {
    env.addListener(type, onGesture);
  }

  return cleanup;
}
