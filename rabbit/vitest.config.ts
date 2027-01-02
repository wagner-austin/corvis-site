import { defineConfig } from "vitest/config";

const domTests = [
  "src/audio.test.ts",
  "src/input.test.ts",
  "src/runtime.test.ts",
  "src/scene.test.ts",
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
        "src/autostart.ts",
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
