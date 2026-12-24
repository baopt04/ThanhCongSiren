import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";
import { visualizer } from "rollup-plugin-visualizer";

const isAnalyze =
  process.env.ANALYZE === "true" ||
  process.argv.includes("--analyze") ||
  process.argv.includes("-a");

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    ...(isAnalyze
      ? [
          visualizer({
            filename: "stats.html",
            open: false,
            gzipSize: true,
            brotliSize: true,
          }),
        ]
      : []),
  ],
  esbuild: {
    pure: ["console.log"],
    legalComments: "none",
  },
  build: {
    target: "es2020",
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    minify: "esbuild",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("@tiptap") || id.includes("prosemirror")) {
            return "tiptap-vendor";
          }
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/react-router/") ||
            id.includes("/react-router-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "react-vendor";
          }
          if (
            id.includes("@ant-design/icons") ||
            id.includes("@ant-design/colors") ||
            id.includes("@rc-component/util")
          ) {
            return "icons-vendor";
          }
          if (id.includes("/node_modules/antd/") && !id.endsWith(".css")) {
            return "antd-vendor";
          }
          if (id.includes("@tanstack")) {
            return "query-vendor";
          }
          if (id.includes("axios")) {
            return "axios-vendor";
          }
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
