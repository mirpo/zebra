import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import stylex from "@stylexjs/unplugin"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [stylex.vite({ runtimeInjection: process.env.VITEST === "true" }), react()],
  optimizeDeps: {
    entries: ["src/main.tsx", "src/**/*.stories.tsx"],
    include: ["@stylexjs/stylex/lib/stylex-inject"],
  },
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  test: {
    projects: [
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "stories",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" as const }],
          },
        },
      },
      { test: { name: "unit", include: ["src/**/*.test.ts"], environment: "node" } },
    ],
  },
})
