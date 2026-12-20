#!/usr/bin/env node
/**
 * Local-development replacement for published @peers-touch/ui packages.
 *
 * This is the JavaScript equivalent of a Go `replace` directive: the Dashboard
 * Web migration tree resolves the React DOM UI packages from the sibling
 * peers-social checkout without publishing semver packages. It only creates
 * ignored node_modules links and never edits the committed dependency manifest.
 */
import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dashboardRoot = path.resolve(scriptDir, '..');
const webRoot = path.join(dashboardRoot, 'web');
const localSocialRoot = process.env.PEERS_SOCIAL_ROOT
  ? path.resolve(process.env.PEERS_SOCIAL_ROOT)
  : path.resolve(dashboardRoot, '..', '..', '..', 'peers-social');

const links = [
  {
    packageName: '@peers-touch/ui',
    target: path.join(localSocialRoot, 'packages', 'ui', 'web'),
  },
  {
    packageName: '@peers-touch/ui-composite',
    target: path.join(localSocialRoot, 'packages', 'ui', 'composite'),
  },
];

const scopeRoot = path.join(webRoot, 'node_modules', '@peers-touch');
mkdirSync(scopeRoot, { recursive: true });

for (const link of links) {
  if (!existsSync(path.join(link.target, 'package.json'))) {
    console.error(`Missing local package target for ${link.packageName}: ${link.target}`);
    console.error('Set PEERS_SOCIAL_ROOT to the peers-social worktree and run pnpm install there first.');
    process.exit(1);
  }

  const linkPath = path.join(scopeRoot, link.packageName.split('/')[1]);
  rmSync(linkPath, { recursive: true, force: true });
  symlinkSync(link.target, linkPath, 'dir');
  console.log(`linked ${link.packageName} -> ${link.target}`);
}

console.log('Local UI references are development-only and intentionally not committed.');
