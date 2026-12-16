import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: {
      index: "src/index.tsx",
    },
    format: ["cjs", "esm"],
    dts: true,
    clean: true,
    inlineOnly: false,
    outDir: "dist",
    target: "es2020",
    banner: {
      js: 'import "./index.css";',
    },
  },
  {
    entry: {
      setup: "src/setup/index.ts",
    },
    format: ["cjs", "esm"],
    dts: true,
    inlineOnly: false,
    outDir: "dist",
    target: "es2020",
  },
]);
