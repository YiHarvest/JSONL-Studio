import { defineConfig } from "@playwright/test";

const pages = process.env.PLAYWRIGHT_PAGES === "1";
const origin = pages ? "http://127.0.0.1:4173" : "http://127.0.0.1:1420";

export default defineConfig({
  testDir: "./tests",
  use: {
    channel: "chromium",
    baseURL: `${origin}${pages ? "/JSONL-Studio/" : "/"}`,
    viewport: { width: 1200, height: 820 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: pages
      ? "npm run preview -- --host 127.0.0.1 --port 4173 --base /JSONL-Studio/"
      : "npm run dev",
    // The dev server answers "/" before it can transform a module, so a cold
    // start is only ready once the heaviest module of the first page compiles.
    url: pages ? `${origin}/JSONL-Studio/` : `${origin}/src/App.tsx`,
    // Leave room for a slow first compile on a loaded machine.
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
});
