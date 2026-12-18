#!/usr/bin/env node
// Canonical packaging step for the official Peers plugin tap.
//
// The Host installs a git tap by cloning it and copying the plugin subdirectory
// verbatim; it never runs a frontend build. The runtime loads the entry bundles
// declared in each package's applet.manifest.json / plugin.json at the PACKAGE
// ROOT (`main.web.bundle` for Desktop/Web, `main.lynx.bundle` for native).
// Rspeedy emits them under `<project>/dist`, so this script builds each Lynx
// package and promotes the dual-env bundles to the package root. Those root
// bundles are the shippable artifacts and are tracked in git (only `dist/` is
// ignored), making a fresh `git clone` install runnable without a toolchain.
//
// Run from the repository root: `node build-plugins.mjs` (or `pnpm build:plugins`).

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

// `pkgDir` holds plugin.json/applet.manifest.json and the promoted root bundles.
// `projectDir` is the Rspeedy project (the package root for storefront, the
// `frontend/` subdirectory for the applets).
const packages = [
  { id: 'peers.storefront', pkgDir: 'storefront', projectDir: 'storefront' },
  { id: 'peers.hello', pkgDir: 'applets/peers.hello', projectDir: 'applets/peers.hello/frontend' },
  {
    id: 'peers.dashboard',
    pkgDir: 'applets/peers.dashboard',
    projectDir: 'applets/peers.dashboard/frontend',
  },
];

const BUNDLES = ['main.web.bundle', 'main.lynx.bundle'];

function resolveRspeedy(projectDir) {
  const localBin = path.join(projectDir, 'node_modules', '.bin', 'rspeedy');
  if (existsSync(localBin)) return localBin;
  // Some checkouts share a toolchain via a symlinked node_modules; fall back to
  // a globally available binary only when the local install is absent.
  return 'rspeedy';
}

function buildPackage(spec) {
  const pkgAbs = path.join(repoRoot, spec.pkgDir);
  const projectAbs = path.join(repoRoot, spec.projectDir);
  const distAbs = path.join(projectAbs, 'dist');

  for (const bundle of BUNDLES) {
    rmSync(path.join(pkgAbs, bundle), { force: true });
  }

  const rspeedy = resolveRspeedy(projectAbs);
  const result = spawnSync(rspeedy, ['build'], {
    cwd: projectAbs,
    encoding: 'utf8',
    stdio: 'pipe',
    shell: rspeedy === 'rspeedy',
  });

  if (result.status !== 0) {
    // A missing local toolchain must not silently ship stale artifacts.
    throw new Error(
      [
        `[${spec.id}] rspeedy build failed (${rspeedy})`,
        result.stdout ?? '',
        result.stderr ?? '',
        'Install dependencies in the project directory (pnpm install) and retry.',
      ].join('\n'),
    );
  }

  const promoted = [];
  for (const bundle of BUNDLES) {
    const source = path.join(distAbs, bundle);
    if (!existsSync(source)) continue; // e.g. a single-env package
    copyFileSync(source, path.join(pkgAbs, bundle));
    promoted.push(bundle);
  }
  if (promoted.length === 0) {
    throw new Error(`[${spec.id}] no bundles found in ${path.relative(repoRoot, distAbs)}`);
  }
  console.log(`✓ ${spec.id}: promoted ${promoted.join(', ')} to ${spec.pkgDir}/`);
}

let failed = 0;
for (const spec of packages) {
  try {
    buildPackage(spec);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${spec.id}\n${error.message}\n`);
  }
}

if (failed > 0) {
  console.error(`build-plugins: ${failed} package(s) failed`);
  process.exit(1);
}

// The Host contract requires manifest.integrity.files hashes for the promoted
// entries; regenerate them from the final root bundles so a fresh git clone
// install passes the fail-closed adoption gate.
const integrity = spawnSync(process.execPath, [path.join(repoRoot, 'emit-integrity.mjs')], {
  cwd: repoRoot,
  encoding: 'utf8',
});
if (integrity.status !== 0) {
  console.error(integrity.stdout ?? '');
  console.error(integrity.stderr ?? '');
  process.exit(1);
}
process.stdout.write(integrity.stdout ?? '');

console.log('build-plugins: all packages ready');
