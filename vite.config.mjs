import { defineConfig } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import { resolve } from "node:path";
import { generateStatic } from "./scripts/static-pages.mjs";

export default defineConfig({
  base: "/",
  plugins: [
    vue(),
    {
      name: "ohos-python-static-pages",
      apply: "build",
      async closeBundle() {
        await generateStatic({
          outDir: resolve(import.meta.dirname, "dist"),
          siteOrigin: process.env.SITE_ORIGIN || "https://ohos-python.com",
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        download: resolve(import.meta.dirname, "download/index.html"),
        pypi: resolve(import.meta.dirname, "ohos-pypi-ports/index.html"),
      },
    },
  },
  test: { include: ["tests/*.test.mjs"], pool: "threads" },
});
