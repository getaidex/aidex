import { defineConfig } from "tsup";
import { baseTsupConfig } from "../../tsup.config.base";

export default defineConfig([
  {
    ...baseTsupConfig,
    entry: ["src/index.ts"],
  },
  {
    entry: ["src/cli.ts"],
    format: ["esm"],
    target: "es2022",
    dts: false,
    sourcemap: true,
    clean: false,
    splitting: false,
    skipNodeModulesBundle: true,
  },
]);
