import { defineConfig } from "tsup";
import { baseTsupConfig } from "../../tsup.config.base";

export default defineConfig({ ...baseTsupConfig, entry: ["src/index.ts", "src/browser.ts"], splitting: true, clean: true });
