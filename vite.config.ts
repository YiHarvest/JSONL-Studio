import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react()],
  server: {
    port: 1420,
    strictPort: true,
    // Walking the Rust build tree blocks the server for seconds at startup.
    watch: { ignored: ["**/src-tauri/target/**"] },
    // Compile what the first page and the lazy record editor need on start.
    warmup: {
      clientFiles: ["src/main.tsx", "src/components/RecordEditor.tsx"],
    },
  },
  clearScreen: false,
  test: { include: ["src/**/*.test.ts"] },
});
