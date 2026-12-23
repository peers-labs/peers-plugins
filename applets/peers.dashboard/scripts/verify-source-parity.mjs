#!/usr/bin/env node
/**
 * Verify the imported Station-bundled Dashboard Go snapshot has not drifted
 * from the authoritative peers-social working tree.
 *
 * The React Web tree is intentionally transformed during migration (localized
 * dictionaries, package metadata, Vite base/dependency resolution), so this
 * check covers the backend Go package only.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const containerRoot = path.resolve(pluginRoot, '..', '..', '..');

function resolveSourceRoot() {
  if (process.env.PEERS_TOUCH_ROOT) return path.resolve(process.env.PEERS_TOUCH_ROOT);
  if (process.env.PEERS_SOCIAL_ROOT) return path.resolve(process.env.PEERS_SOCIAL_ROOT);
  // Default sibling worktrees, preferring the peers-touch/peers-android layout
  // that carries apps/station/app/go.mod, then the legacy peers-social checkout.
  for (const name of ['peers-touch', 'peers-android', 'peers-social']) {
    const candidate = path.join(containerRoot, name);
    if (existsSync(path.join(candidate, 'apps', 'station', 'app', 'go.mod'))) return candidate;
  }
  return path.join(containerRoot, 'peers-social');
}

const sourceRoot = resolveSourceRoot();
const sourceDir = path.join(sourceRoot, 'apps', 'station', 'app', 'subserver', 'dashboard');
const importedDir = path.join(pluginRoot, 'service', 'station-bundled', 'dashboard');

function walk(root) {
  const files = new Map();
  function visit(directory, relativePrefix) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === '.DS_Store') continue;
      const absolute = path.join(directory, entry.name);
      const relative = relativePrefix ? path.join(relativePrefix, entry.name) : entry.name;
      if (entry.isDirectory()) {
        if (relative === 'web') continue;
        visit(absolute, relative);
      } else if (entry.isFile()) {
        const digest = createHash('sha256').update(readFileSync(absolute)).digest('hex');
        files.set(relative.split(path.sep).join('/'), digest);
      }
    }
  }
  visit(root, '');
  return files;
}

if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
  console.error(JSON.stringify({ ok: false, message: 'authoritative Dashboard source not found', sourceDir }, null, 2));
  process.exit(1);
}
if (!existsSync(importedDir) || !statSync(importedDir).isDirectory()) {
  console.error(JSON.stringify({ ok: false, message: 'imported Dashboard snapshot not found', importedDir }, null, 2));
  process.exit(1);
}

const sourceFiles = walk(sourceDir);
const importedFiles = walk(importedDir);
const missingInPlugin = [...sourceFiles.keys()].filter((file) => !importedFiles.has(file)).sort();
const extraInPlugin = [...importedFiles.keys()].filter((file) => !sourceFiles.has(file)).sort();
const modified = [...sourceFiles.entries()]
  .filter(([file, digest]) => importedFiles.get(file) && importedFiles.get(file) !== digest)
  .map(([file]) => file)
  .sort();

const ok = missingInPlugin.length === 0 && extraInPlugin.length === 0 && modified.length === 0;
const evidence = {
  ok,
  evidenceClass: 'SOURCE_PARITY_CHECK',
  sourceDir,
  importedDir,
  sourceFileCount: sourceFiles.size,
  importedFileCount: importedFiles.size,
  missingInPlugin,
  extraInPlugin,
  modified,
};
console.log(JSON.stringify(evidence, null, 2));
if (!ok) process.exit(1);
