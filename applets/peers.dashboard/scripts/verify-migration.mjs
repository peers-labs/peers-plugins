#!/usr/bin/env node
/**
 * Repeatable verification for the peers.dashboard migration slice.
 *
 * This gate intentionally stays zero-dependency. It verifies package-owned
 * manifests and integrity hashes, migration inventory files, and the framework-
 * agnostic Lynx gateway tests. Full Web build and Station Go tests are owned by
 * their source workspaces until the cross-repo dependency/module strategy is
 * settled; pass --with-web-build and PEERS_SOCIAL_ROOT to opt into those checks.
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(pluginRoot, '..', '..');
const socialRoot = process.env.PEERS_SOCIAL_ROOT ? path.resolve(process.env.PEERS_SOCIAL_ROOT) : '';
const args = new Set(process.argv.slice(2));
const failures = [];
const passes = [];

function check(name, condition, detail = '') {
  if (condition) {
    passes.push({ name, detail });
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push({ name, detail });
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function readJson(relativePath) {
  const absolutePath = path.join(pluginRoot, relativePath);
  try {
    return JSON.parse(readFileSync(absolutePath, 'utf8'));
  } catch (error) {
    failures.push({ name: `parse JSON ${relativePath}`, detail: String(error?.message ?? error) });
    return null;
  }
}

function exists(relativePath) {
  return existsSync(path.join(pluginRoot, relativePath));
}

function sha256(relativePath) {
  return `sha256:${createHash('sha256').update(readFileSync(path.join(pluginRoot, relativePath))).digest('hex')}`;
}

const pluginManifest = readJson('plugin.json');
const appletManifest = readJson('applet.manifest.json');
const webManifest = readJson('web/migration-manifest.json');
const backendManifest = readJson('service/backend-migration-manifest.json');

check('plugin.json identity', pluginManifest?.id === 'peers.dashboard' && pluginManifest?.type === 'applet');
check('applet.manifest identity', appletManifest?.id === 'peers.dashboard');
check('web migration manifest', webManifest?.schema === 'peers.dashboard.web-migration/v1'
  && Array.isArray(webManifest.pages) && webManifest.pages.length === 15
  && Array.isArray(webManifest.apiModules) && webManifest.apiModules.length === 15,
`pages=${webManifest?.pages?.length ?? 0}, apiModules=${webManifest?.apiModules?.length ?? 0}`);
check('backend migration manifest', backendManifest?.schema === 'peers.dashboard.backend-migration/v1'
  && backendManifest.status === 'SOURCE_IMPORTED_STATION_MODULE_STILL_AUTHORITATIVE');

for (const relativePath of [
  'web/MIGRATION.md',
  'web/package.json',
  'web/vite.config.ts',
  'web/src/i18n.ts',
  'web/src/locales/en/dashboard.json',
  'web/src/locales/zh-CN/dashboard.json',
  'service/README.md',
  'service/station-bundled/dashboard/subserver.go',
  'service/station-bundled/dashboard/handler.go',
]) {
  check(`required path ${relativePath}`, exists(relativePath));
}

if (appletManifest?.integrity?.files) {
  for (const [relativePath, expected] of Object.entries(appletManifest.integrity.files)) {
    check(`integrity ${relativePath}`, exists(relativePath) && sha256(relativePath) === expected);
  }
}

const frontendTest = spawnSync(
  process.execPath,
  ['--experimental-strip-types', '--test', 'src/dashboard-model.test.ts', 'src/dashboard-gateway.test.ts'],
  { cwd: path.join(pluginRoot, 'frontend'), encoding: 'utf8' },
);
check('Lynx dashboard gateway/model tests', frontendTest.status === 0, '12 node:test cases expected');
if (frontendTest.status !== 0) {
  console.error(frontendTest.stdout);
  console.error(frontendTest.stderr);
}

const packageTest = spawnSync(process.execPath, ['--test', 'tests/plugin-package.test.mjs'], {
  cwd: pluginRoot,
  encoding: 'utf8',
});
check('dashboard package contract tests', packageTest.status === 0, 'manifest, inventory, and integrity assertions');
if (packageTest.status !== 0) {
  console.error(packageTest.stdout);
  console.error(packageTest.stderr);
}

if (args.has('--with-web-build')) {
  const webBuild = spawnSync('pnpm', ['build'], {
    cwd: path.join(pluginRoot, 'web'),
    stdio: 'inherit',
  });
  check('migrated React Web production build', webBuild.status === 0);
}

const stationGoModuleRoot = socialRoot ? path.join(socialRoot, 'apps', 'station', 'app') : '';

if (args.has('--with-source-go-test')) {
  if (!stationGoModuleRoot || !existsSync(path.join(stationGoModuleRoot, 'go.mod'))) {
    check('source Station dashboard Go tests', false, 'Set PEERS_SOCIAL_ROOT to peers-social worktree');
  } else {
    const goTest = spawnSync('go', ['test', './subserver/dashboard/...'], {
      cwd: stationGoModuleRoot,
      stdio: 'inherit',
    });
    check('source Station dashboard Go tests', goTest.status === 0);
  }
}

if (args.has('--with-station-embed')) {
  const stationDashboardRoot = stationGoModuleRoot
    ? path.join(stationGoModuleRoot, 'subserver', 'dashboard')
    : '';
  const stationWebRoot = path.join(stationDashboardRoot, 'web');
  const stationWebDist = path.join(stationWebRoot, 'dist');
  if (!stationGoModuleRoot || !existsSync(path.join(stationGoModuleRoot, 'go.mod'))
    || !existsSync(path.join(stationDashboardRoot, 'embed.go'))) {
    check('plugin web artifact embeds in Station Dashboard Go package', false, 'Set PEERS_SOCIAL_ROOT to peers-social worktree');
  } else {
    const backupRoot = mkdtempSync(path.join(os.tmpdir(), 'peers-dashboard-station-dist-'));
    const backupDist = path.join(backupRoot, 'dist');
    const hadTrackedDist = existsSync(stationWebDist);
    if (hadTrackedDist) {
      cpSync(stationWebDist, backupDist, { recursive: true });
    }
    let buildPassed = false;
    let embedPassed = false;
    try {
      const embeddedBuild = spawnSync('pnpm', ['build'], {
        cwd: path.join(pluginRoot, 'web'),
        stdio: 'inherit',
        env: { ...process.env, PEERS_DASHBOARD_WEB_BASE: '/dashboard/' },
      });
      buildPassed = embeddedBuild.status === 0;
      if (buildPassed) {
        rmSync(stationWebDist, { recursive: true, force: true });
        cpSync(path.join(pluginRoot, 'web', 'dist'), stationWebDist, { recursive: true });
        const embedTest = spawnSync('go', ['test', '-count=1', './subserver/dashboard'], {
          cwd: stationGoModuleRoot,
          stdio: 'inherit',
        });
        embedPassed = embedTest.status === 0;
      }
    } finally {
      rmSync(stationWebDist, { recursive: true, force: true });
      if (hadTrackedDist) {
        cpSync(backupDist, stationWebDist, { recursive: true });
      }
      rmSync(backupRoot, { recursive: true, force: true });
    }
    check('Station-base plugin web production build', buildPassed, 'base=/dashboard/ for go:embed serving');
    check(
      'plugin web artifact embeds in Station Dashboard Go package',
      buildPassed && embedPassed,
      buildPassed
        ? 'go:embed web/dist compiled by authoritative Station module; tracked dist restored'
        : 'Skipped because Station-base web build failed',
    );
  }
}

if (args.has('--with-install-journey')) {
  const cargoRoot = socialRoot ? path.join(socialRoot, 'apps', 'desktop', 'src-tauri') : '';
  if (!cargoRoot || !existsSync(path.join(cargoRoot, 'Cargo.toml'))) {
    check('real Desktop install kernel journey', false, 'Set PEERS_SOCIAL_ROOT to peers-social worktree');
  } else {
    const installJourney = spawnSync('cargo', [
      'test',
      '--bin',
      'peers-touch-desktop',
      'real_peers_plugins_dashboard_local_journey',
      '--',
      '--ignored',
      '--nocapture',
    ], {
      cwd: cargoRoot,
      encoding: 'utf8',
      env: { ...process.env, PEERS_PLUGINS_HOME: repoRoot },
    });
    check(
      'real Desktop install kernel journey',
      installJourney.status === 0,
      'ignored Rust exact-source test installs and uninstalls peers.dashboard in an isolated root',
    );
    if (installJourney.status !== 0) {
      console.error(installJourney.stdout);
      console.error(installJourney.stderr);
    }
  }
}

if (args.has('--with-source-parity')) {
  const sourceParityScript = path.join(pluginRoot, 'scripts', 'verify-source-parity.mjs');
  if (!existsSync(sourceParityScript)) {
    check('Go snapshot source parity', false, 'verify-source-parity.mjs is missing');
  } else {
    const parity = spawnSync(process.execPath, [sourceParityScript], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: { ...process.env, PEERS_SOCIAL_ROOT: socialRoot || process.env.PEERS_SOCIAL_ROOT },
    });
    let detail = 'authoritative peers-social Dashboard Go tree matches the imported snapshot';
    if (parity.status !== 0) {
      try {
        detail = JSON.parse(parity.stdout || parity.stderr).modified?.join(', ') || 'parity differences found';
      } catch {
        detail = 'parity check failed';
      }
    }
    check('Go snapshot source parity', parity.status === 0, detail);
    if (parity.status !== 0) {
      console.error(parity.stdout);
      console.error(parity.stderr);
    }
  }
}

if (args.has('--with-live-gateway')) {
  const liveGatewayScript = path.join(pluginRoot, 'scripts', 'verify-live-desktop-gateway.mjs');
  if (!existsSync(liveGatewayScript)) {
    check('live fedlab-a Desktop gateway install', false, 'verify-live-desktop-gateway.mjs is missing');
  } else {
    const liveGateway = spawnSync(process.execPath, [liveGatewayScript], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: process.env,
    });
    check(
      'live fedlab-a Desktop gateway install',
      liveGateway.status === 0,
      'real Desktop HTTP gateway installs, enables, resolves, and integrity-checks the plugin record',
    );
    if (liveGateway.status !== 0) {
      console.error(liveGateway.stdout);
      console.error(liveGateway.stderr);
    } else {
      console.log(liveGateway.stdout.trim());
    }
  }
}

if (args.has('--with-conformance')) {
  const conformanceScript = socialRoot
    ? path.join(socialRoot, 'tooling', 'scripts', 'plugin-conformance', 'conformance.py')
    : '';
  if (!conformanceScript || !existsSync(conformanceScript)) {
    check('plugin conformance', false, 'Set PEERS_SOCIAL_ROOT to peers-social worktree');
  } else {
    const conformance = spawnSync('uv', [
      'run', '--with', 'jsonschema', 'python3', conformanceScript, '--require-external',
    ], { cwd: socialRoot, stdio: 'inherit' });
    check('plugin conformance', conformance.status === 0, '24 schema/sample/drift checks expected');
  }
}

if (args.has('--with-desktop-runtime')) {
  const runtimeGate = socialRoot
    ? path.join(socialRoot, 'tooling', 'scripts', 'applet-desktop-runtime-gate.mjs')
    : '';
  const bundleEntry = appletManifest?.load?.desktop?.entry ?? appletManifest?.entries?.lynx;
  if (!runtimeGate || !existsSync(runtimeGate) || !bundleEntry || !existsSync(path.join(pluginRoot, bundleEntry))) {
    check('Desktop Lynx runtime mount', false, 'Set PEERS_SOCIAL_ROOT and build the desktop bundle');
  } else {
    let runtimePassed = false;
    for (let attempt = 1; attempt <= 2 && !runtimePassed; attempt += 1) {
      const tempPackage = mkdtempSync(path.join(os.tmpdir(), 'peers-dashboard-runtime-'));
      try {
        cpSync(path.join(pluginRoot, 'applet.manifest.json'), path.join(tempPackage, 'manifest.json'));
        cpSync(path.join(pluginRoot, bundleEntry), path.join(tempPackage, bundleEntry));
        const runtime = spawnSync(process.execPath, [
          runtimeGate,
          tempPackage,
          '--product-app',
          '--expect-text=Peers Dashboard',
        ], { cwd: socialRoot, stdio: 'inherit' });
        runtimePassed = runtime.status === 0;
      } finally {
        rmSync(tempPackage, { recursive: true, force: true });
      }
    }
    check('Desktop Lynx runtime mount', runtimePassed, 'controlled Lynx web host with mocked bridge (one Chrome harness retry allowed)');
  }
}

console.log(`\n${passes.length} passed, ${failures.length} failed`);
if (failures.length > 0) process.exitCode = 1;
