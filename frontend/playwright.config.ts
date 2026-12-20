import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 240000,
  expect: { timeout: 20000 },
  use: {
    actionTimeout: 15000,
    baseURL: process.env.WEB_URL || "http://127.0.0.1:3000",
    channel: process.env.PW_CHANNEL || "chrome",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 970 },
  },
});
