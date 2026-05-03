import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

const host = process.env.TAURI_DEV_HOST;

// Reuse Webamp's own Vite config: it knows how to handle .wsz/.mp3 assets,
// the butterchurn worker, and the workspace's TypeScript sources.
export default defineConfig(async () => ({
  plugins: [react()],
  root: path.resolve(__dirname, "windows"),
  publicDir: path.resolve(__dirname, "../webamp/demo"),
  resolve: {
    alias: {
      // Let entry files import directly from the webamp source workspace.
      "webamp-src": path.resolve(__dirname, "../webamp"),
    },
  },
  // Treat the same asset extensions Webamp's demo uses.
  assetsInclude: ["**/*.wsz", "**/*.mp3"],
  // Tauri expects the dev server on a fixed port.
  clearScreen: false,
  server: {
    host: host || false,
    port: 1420,
    strictPort: true,
    hmr: host
      ? { protocol: "ws", host, port: 1421 }
      : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
    // Vite restricts file access to the project root by default; we import
    // Webamp's source directly from a sibling workspace package, so allow
    // reads up to the monorepo root.
    fs: {
      allow: [path.resolve(__dirname, "../..")],
    },
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    target: "esnext",
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "windows/main/index.html"),
        equalizer: path.resolve(__dirname, "windows/equalizer/index.html"),
        playlist: path.resolve(__dirname, "windows/playlist/index.html"),
      },
    },
  },
  optimizeDeps: {
    include: ["winamp-eqf"],
  },
}));
