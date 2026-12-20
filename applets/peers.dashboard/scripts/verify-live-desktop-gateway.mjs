#!/usr/bin/env node
/**
 * Verify peers.dashboard through a running Desktop dev gateway.
 *
 * This is intentionally an explicit live-environment check. It installs or
 * updates the plugin from this peers-plugins checkout through the same HTTP
 * command gateway used by the Desktop dev shell, enables the record, resolves
 * its materialised directory, and verifies manifest integrity on disk.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const defaultTapRoot = path.resolve(pluginRoot, '..', '..');

function option(name, envName, defaultValue) {
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1];
  return process.env[envName] ?? defaultValue;
}

const gatewayUrl = option('gateway-url', 'PEERS_DESKTOP_GATEWAY_URL', 'http://127.0.0.1:3630')
  .replace(/\/+$/, '');
const tapRoot = path.resolve(option('plugin-root', 'PEERS_PLUGINS_HOME', defaultTapRoot));
const pluginSubdir = option('plugin-subdir', 'PEERS_DASHBOARD_SUBDIR', 'applets/peers.dashboard');
const pluginDir = path.join(tapRoot, pluginSubdir);
const pluginManifest = JSON.parse(readFileSync(path.join(pluginDir, 'plugin.json'), 'utf8'));
const pluginId = option('plugin-id', 'PEERS_DASHBOARD_PLUGIN_ID', pluginManifest.id);
const shouldEnable = !process.argv.includes('--no-enable');

function fail(message, details) {
  console.error(JSON.stringify({ ok: false, pluginId, gatewayUrl, message, details }, null, 2));
  process.exit(1);
}

async function rpc(command, args = {}) {
  let response;
  try {
    response = await fetch(`${gatewayUrl}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cmd: command, args }),
    });
  } catch (error) {
    fail(`gateway request failed: ${command}`, { cause: String(error?.message ?? error) });
  }

  const raw = await response.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    fail(`gateway returned non-JSON for ${command}`, { status: response.status, raw: raw.slice(0, 500) });
  }

  if (!response.ok || body.ok === false) {
    fail(`gateway command failed: ${command}`, { status: response.status, body });
  }
  return body.data;
}

function sha256File(filePath) {
  return `sha256:${createHash('sha256').update(readFileSync(filePath)).digest('hex')}`;
}

const kernel = await rpc('extensibility_kernel_info');
const installed = await rpc('extensibility_install', {
  kind: 'local',
  locator: tapRoot,
  pluginSubdir,
});

let enabled = installed;
if (shouldEnable) {
  enabled = await rpc('extensibility_set_state', { id: pluginId, state: 'enabled' });
}

const resolved = await rpc('extensibility_resolve_applet', { id: pluginId });
const installedDir = path.resolve(String(resolved.directory ?? ''));
const appletManifest = resolved.manifest;

if (!installedDir || !existsSync(path.join(installedDir, 'plugin.json'))) {
  fail('resolved plugin directory is missing plugin.json', { installedDir, resolved });
}
if (appletManifest?.id !== pluginId) {
  fail('resolved manifest id mismatch', { expected: pluginId, actual: appletManifest?.id });
}

const desktopEntry = appletManifest?.load?.desktop?.entry ?? appletManifest?.entries?.web;
if (!desktopEntry || !existsSync(path.join(installedDir, desktopEntry))) {
  fail('desktop bundle is missing from installed plugin', { desktopEntry, installedDir });
}

for (const forbidden of ['frontend/node_modules', 'web/node_modules']) {
  if (existsSync(path.join(installedDir, forbidden))) {
    fail('development dependency tree was materialised into live plugin', { forbidden, installedDir });
  }
}

const integrityFiles = appletManifest?.integrity?.files ?? {};
const integrityChecks = Object.entries(integrityFiles).map(([relativePath, expected]) => {
  const absolutePath = path.join(installedDir, relativePath);
  if (!existsSync(absolutePath)) {
    fail('integrity target missing', { relativePath, installedDir });
  }
  const actual = sha256File(absolutePath);
  if (actual !== expected) {
    fail('installed bundle integrity mismatch', { relativePath, expected, actual });
  }
  return { path: relativePath, status: 'match' };
});

const recordsPath = path.join(String(kernel.root ?? ''), 'records.json');
let record = enabled;
if (existsSync(recordsPath)) {
  const records = JSON.parse(readFileSync(recordsPath, 'utf8'));
  const found = (records.installed ?? []).find((entry) => entry.id === pluginId);
  if (!found) fail('plugin record missing from records.json', { recordsPath });
  if (shouldEnable && found.state !== 'enabled') {
    fail('plugin record is not enabled', { recordsPath, state: found.state });
  }
  record = found;
}

const evidence = {
  ok: true,
  evidenceClass: 'REAL_PRODUCT_PATH',
  gatewayUrl,
  pluginId,
  tapRoot,
  pluginSubdir,
  kernelRoot: kernel.root,
  recordsPath,
  installedDir,
  revision: record.revision ?? installed.revision,
  integrity: record.integrity ?? installed.integrity,
  state: record.state,
  desktopEntry,
  integrityChecks,
};
console.log(JSON.stringify(evidence, null, 2));
