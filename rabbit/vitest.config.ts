import { defineConfig } from "vitest/config";

const domTests = [
  "src/audio/controller.test.ts",
  "src/entities/SceneSprite.animation.test.ts",
  "src/input/Keyboard.test.ts",
  "src/input/Touch.test.ts",
  "src/input/arbiter.test.ts",
  "src/input/controller.test.ts",
  "src/input/factory.test.ts",
  "src/input/handlers.hop.test.ts",
  "src/input/handlers.walk.test.ts",
  "src/input/reducer.test.ts",
  "src/io/browser.test.ts",
  "src/io/character-io.test.ts",
  "src/io/config-io.test.ts",
  "src/io/events.test.ts",
  "src/io/progressive-io.test.ts",
  "src/io/scene-io.test.ts",
  "src/io/transport.test.ts",
  "src/loaders/sprites.test.ts",
  "src/main.test.ts",
  "src/rendering/SceneRenderer.test.ts",
  "src/rendering/Viewport.test.ts",
  "src/testing/fixtures.test.ts",
];

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          include: ["src/**/*.test.ts"],
          exclude: domTests,
        },
      },
      {
        extends: true,
        test: { name: "dom", environment: "jsdom", include: domTests },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/sprites/**",
        "src/**/index.ts",
        "src/io/autostart.ts",
      ],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
