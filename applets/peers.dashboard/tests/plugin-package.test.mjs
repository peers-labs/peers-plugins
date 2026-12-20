import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(testsDir, '..');

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(pluginRoot, relativePath), 'utf8'));
}

function sha256File(relativePath) {
  return `sha256:${createHash('sha256').update(readFileSync(path.join(pluginRoot, relativePath))).digest('hex')}`;
}

test('plugin and applet manifests identify the same dashboard plugin', () => {
  const plugin = readJson('plugin.json');
  const applet = readJson('applet.manifest.json');

  assert.equal(plugin.schema, 'peers.plugin/v1');
  assert.equal(plugin.id, 'peers.dashboard');
  assert.equal(plugin.type, 'applet');
  assert.equal(applet.id, plugin.id);
  assert.equal(applet.entries.lynx, 'main.lynx.bundle');
  assert.equal(applet.entries.web, 'main.web.bundle');
});

test('migration inventories and runtime bundles are present', () => {
  for (const relativePath of [
    'README.md',
    'contracts/README.md',
    'docs/README.md',
    'main.lynx.bundle',
    'main.web.bundle',
    'web/migration-manifest.json',
    'service/backend-migration-manifest.json',
    'service/station-bundled/dashboard/subserver.go',
  ]) {
    assert.ok(existsSync(path.join(pluginRoot, relativePath)), `missing ${relativePath}`);
  }

  const web = readJson('web/migration-manifest.json');
  const backend = readJson('service/backend-migration-manifest.json');
  assert.equal(web.schema, 'peers.dashboard.web-migration/v1');
  assert.ok(web.pages.length >= 15);
  assert.ok(web.apiModules.length >= 15);
  assert.equal(backend.schema, 'peers.dashboard.backend-migration/v1');
  assert.equal(backend.status, 'SOURCE_IMPORTED_STATION_MODULE_STILL_AUTHORITATIVE');
});

test('integrity table matches promoted bundles byte-for-byte', () => {
  const applet = readJson('applet.manifest.json');
  for (const [relativePath, expected] of Object.entries(applet.integrity.files)) {
    assert.match(expected, /^sha256:[0-9a-f]{64}$/);
    assert.ok(existsSync(path.join(pluginRoot, relativePath)), `missing integrity target ${relativePath}`);
    assert.equal(
      sha256File(relativePath),
      expected,
      `integrity mismatch for ${relativePath}; run node emit-integrity.mjs after promoting bundles`,
    );
  }
});
