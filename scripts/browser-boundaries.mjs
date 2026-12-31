import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const fromTsup = createRequire(require.resolve('tsup/package.json'));
const root = fileURLToPath(new URL('../', import.meta.url));

const targets = {
  'admin-browser': [
    ['admin', '@aidex/admin/browser'],
    ['admin-elements', '@aidex/admin-elements'],
    ['admin-react', '@aidex/admin-react'],
    ['admin-angular', '@aidex/admin-angular'],
    ['admin-vue', '@aidex/admin-vue'],
  ],
  'sdk-browser': [['sdk', '@aidex/sdk']],
};

export async function verifyBrowserBoundaries(id) {
  const { build } = fromTsup('esbuild');
  for (const [directory, specifier] of targets[id]) {
    const result = await build({
      stdin: {
        contents: `export * from ${JSON.stringify(specifier)};`,
        resolveDir: resolve(root, 'packages', directory),
      },
      bundle: true,
      platform: 'browser',
      format: 'esm',
      write: false,
      outdir: resolve(root, 'dist'),
      metafile: true,
      logLevel: 'silent',
    });
    if (Object.keys(result.metafile.inputs).some((path) =>
      /(?:anthropic-ai|google\+genai|\/openai\/|FileAdminSnapshotStore|capabilities-runtime)/i.test(path))) {
      throw new Error(`Server dependency found in ${specifier}`);
    }
  }
  return targets[id].map(([, specifier]) => specifier);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const id of Object.keys(targets)) {
    try {
      console.log(`${id}: ${(await verifyBrowserBoundaries(id)).join(', ')}`);
    } catch (error) {
      console.error(`${id}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
