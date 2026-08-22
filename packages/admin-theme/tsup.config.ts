import { defineConfig } from "tsup";
import { baseTsupConfig } from "../../tsup.config.base";

// Additive: this package's actual deliverable is a static CSS asset
// alongside its (small, optional) TS export — the base config's entry is
// TS-only, so tokens.css is added as a second esbuild entry point rather
// than bundled into the JS output. esbuild processes a .css entry natively
// (no loader/plugin needed) and emits it unchanged at dist/tokens.css.
export default defineConfig({
  ...baseTsupConfig,
  entry: ["src/index.ts", "src/tokens.css"],
});
