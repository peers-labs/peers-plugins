#!/usr/bin/env node
/**
 * Reproducible source alias for the ReactLynx Dashboard frontend.
 *
 * `@peers-touch/ui-lynx` and `@peers-touch/applet-sdk` are developed in the
 * peers-touch monorepo and are not published to the npm registry yet. This
 * script is the JavaScript equivalent of a Go `replace` directive: it creates
 * ignored `frontend/node_modules/@peers-touch/*` symlinks into a local
 * peers-touch checkout. It never edits the committed dependency manifest or
 * the pnpm lockfile.
 *
 * The publisher resolves the same packages to its pinned Peers source snapshot
 * through its own alias; this linker only serves standalone local builds and
 * tests.
 *
 * Resolution order for the peers-touch root:
 *   1. PEERS_TOUCH_ROOT
 *   2. ../peers-touch (canonical checkout)
 *   3. ../peers-android (linked worktree carrying the in-flight UI work)
 *
 * Run from the frontend with `pnpm run link:peers`, or directly with
 * `PEERS_TOUCH_ROOT=/path/to/peers-touch node scripts/link-peers-source.mjs`.
 */
import { existsSync, lstatSync, mkdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dashboardRoot = path.resolve(scriptDir, '..');
const frontendRoot = path.join(dashboardRoot, 'frontend');
const containerRoot = path.resolve(dashboardRoot, '..', '..', '..');

function candidateRoots() {
  const roots = [];
  if (process.env.PEERS_TOUCH_ROOT) roots.push(path.resolve(process.env.PEERS_TOUCH_ROOT));
  roots.push(path.join(containerRoot, 'peers-touch'));
  roots.push(path.join(containerRoot, 'peers-android'));
  return roots;
}

function isPeersTouchRoot(root) {
  return (
    existsSync(path.join(root, 'packages', 'ui', 'lynx', 'package.json')) &&
    existsSync(path.join(root, 'packages', 'applet-sdk', 'package.json'))
  );
}

const root = candidateRoots().find(isPeersTouchRoot);
if (!root) {
  console.error('Could not find a peers-touch checkout containing packages/ui/lynx and packages/applet-sdk.');
  console.error('Set PEERS_TOUCH_ROOT to the peers-touch repository root (after pnpm install there).');
  process.exit(1);
}

const links = [
  { packageName: '@peers-touch/ui-lynx', target: path.join(root, 'packages', 'ui', 'lynx') },
  { packageName: '@peers-touch/applet-sdk', target: path.join(root, 'packages', 'applet-sdk') },
];

const scopeRoot = path.join(frontendRoot, 'node_modules', '@peers-touch');
mkdirSync(scopeRoot, { recursive: true });

for (const link of links) {
  if (!existsSync(path.join(link.target, 'package.json'))) {
    console.error(`Missing local package target for ${link.packageName}: ${link.target}`);
    process.exit(1);
  }

  const linkPath = path.join(scopeRoot, link.packageName.split('/')[1]);
  if (existsSync(linkPath)) {
    const stats = lstatSync(linkPath);
    if (!stats.isSymbolicLink()) {
      console.error(`Refusing to replace a real directory at ${linkPath}; remove it manually if intended.`);
      process.exit(1);
    }
    const current = readlinkSync(linkPath);
    if (path.resolve(path.dirname(linkPath), current) === path.resolve(link.target)) {
      console.log(`= ${link.packageName} already linked -> ${link.target}`);
      continue;
    }
    rmSync(linkPath, { recursive: true, force: true });
  }

  symlinkSync(link.target, linkPath, 'dir');
  console.log(`linked ${link.packageName} -> ${link.target}`);
}

const tokensLink = path.join(root, 'packages', 'ui', 'lynx', 'node_modules', '@peers-touch', 'ui-tokens');
if (!existsSync(tokensLink)) {
  console.warn(
    `Warning: ${tokensLink} is missing. Run \`pnpm install\` in ${root} so the ui-lynx workspace dependencies resolve.`,
  );
}

console.log('Peers source links are development-only and intentionally not committed.');
