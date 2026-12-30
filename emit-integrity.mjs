#!/usr/bin/env node
// Emit the mandatory `integrity.files` block for the shippable plugin packages.
//
// The Host applet contract (`@peers-touch/applet-contract`) requires every
// git-tap manifest to declare sha256 hashes for its integrated entries:
//   - `entries.lynx` -> main.lynx.bundle (contract validation)
//   - `load.desktop.entry` -> main.web.bundle (Desktop adoption re-hashes and
//     verifies the served bytes)
// The root bundles are tracked in git, so their hashes are stable; this script
// is idempotent and is also invoked by build-plugins.mjs after promotion.
//
// Run from the repository root: `node emit-integrity.mjs`.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

const packages = [
  'storefront',
  'applets/peers.hello',
  'applets/peers.dashboard',
  'applets/plugin-tester',
];

const ENTRIES = ['main.lynx.bundle', 'main.web.bundle'];

function sha256File(abs) {
  return `sha256:${createHash('sha256').update(readFileSync(abs)).digest('hex')}`;
}

let changed = 0;
for (const pkgDir of packages) {
  const manifestPath = path.join(repoRoot, pkgDir, 'applet.manifest.json');
  if (!existsSync(manifestPath)) {
    console.warn(`! skip ${pkgDir}: applet.manifest.json missing`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const files = {};
  for (const entry of ENTRIES) {
    const bundlePath = path.join(repoRoot, pkgDir, entry);
    if (existsSync(bundlePath)) files[entry] = sha256File(bundlePath);
  }
  if (Object.keys(files).length === 0) {
    console.warn(`! skip ${pkgDir}: no root bundles found`);
    continue;
  }
  manifest.integrity = { algorithm: 'sha256', files };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  changed += 1;
  console.log(`✓ ${pkgDir}: integrity.files for ${Object.keys(files).join(', ')}`);
}

console.log(`emit-integrity: updated ${changed} manifest(s)`);
