import { defineConfig } from "tsup";
import { baseTsupConfig } from "../../tsup.config.base";

// Additive: this package's dist now also ships a static CSS asset for the
// AI Control Center components (Overview, RecentExecutions, RoutingDetail,
// GuardrailActivity) alongside its JS/TS output — same technique as
// @aidex/admin-theme's tokens.css. esbuild processes a .css entry natively
// and emits it unchanged at dist/styles.css.
export default defineConfig({
  ...baseTsupConfig,
  entry: ['src/index.ts', 'src/styles.css'],
});
