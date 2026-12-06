import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    browserName: "chromium",
    launchOptions: {
      executablePath: process.env.LINGOTAP_CHROMIUM_PATH,
    },
  },
  outputDir: ".output/playwright",
});
