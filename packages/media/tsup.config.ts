import { readFile, rm, writeFile } from 'node:fs/promises';
import { defineConfig } from "tsup";
import { baseTsupConfig } from "../../tsup.config.base";

export default defineConfig({
  ...baseTsupConfig,
  entry: ['src/index.ts', 'src/server.ts', 'src/inspect/index.ts', 'src/studio/index.ts', 'src/studio/data.ts'],
  // The generated catalog data gains nothing from source maps, which would embed it twice more.
  async onSuccess() {
    for (const file of ['dist/studio/data.js', 'dist/studio/data.cjs']) {
      const code = await readFile(file, 'utf8');
      await writeFile(file, code.replace(/\/\/# sourceMappingURL=.*\n?$/, ''));
      await rm(`${file}.map`, { force: true });
    }
  },
});
