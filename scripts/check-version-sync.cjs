#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const rootPackage = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const expected = rootPackage.version;
const checks = [
  ['@aidex/content', 'packages/content/src/featurePackage.ts', 'CONTENT_FEATURE_PACKAGE'],
  ['@aidex/design', 'packages/design/src/featurePackage.ts', 'DESIGN_FEATURE_PACKAGE'],
  ['@aidex/document', 'packages/document/src/featurePackage.ts', 'DOCUMENT_FEATURE_PACKAGE'],
  ['@aidex/marketing', 'packages/marketing/src/featurePackage.ts', 'MARKETING_FEATURE_PACKAGE'],
  ['@aidex/media', 'packages/media/src/featurePackage.ts', 'MEDIA_FEATURE_PACKAGE'],
  ['getaidex', 'packages/getaidex/src/index.ts', 'VERSION'],
];
const errors = [];
for (const [name, relative, symbol] of checks) {
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  const match = symbol === 'VERSION'
    ? source.match(/export const VERSION = ['"]([^'"]+)['"];/)
    : source.match(new RegExp(`export const ${symbol}[^=]*=\\s*\\{[\\s\\S]*?version:\\s*['"]([^'"]+)['"]`));
  if (!match) errors.push(`${name}: ${symbol} version declaration not found`);
  else if (match[1] !== expected) errors.push(`${name}: runtime ${match[1]} != root ${expected}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Version synchronization OK (${expected}; ${checks.length} runtime declarations checked).`);
