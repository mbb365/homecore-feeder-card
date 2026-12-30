import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // the pet's photo rides inside the one file the Marketplace serves
    assetsInlineLimit: 1024 * 1024,
    lib: {
      entry: "src/homecore-feeder-card.js",
      formats: ["es"],
      fileName: () => "homecore-feeder-card.js",
    },
    outDir: "dist",
    emptyOutDir: true,
    minify: true,
  },
});
