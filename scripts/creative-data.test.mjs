import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { generated, generatedStudio, studioTarget, target } from './creative-data.mjs';

test('shipped creative data matches docs/creative', () => {
  assert.equal(readFileSync(target, 'utf8'), generated);
  assert.equal(readFileSync(studioTarget, 'utf8'), generatedStudio);
});

test('shipped creative data holds no host paths, credentials or private finds', () => {
  assert.doesNotMatch(generated, /\/Users\/|\/home\/|~\/|[A-Z]:\\\\|BEGIN [A-Z ]*KEY|sk-[A-Za-z0-9]{16}|ghp_|aidex-phase0|inboxQuality|discovery-[0-9a-f]{16}/);
  assert.doesNotMatch(generated, /\/Users\/|\/home\/[a-z]|toolkitRoot/i);
});
