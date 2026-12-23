/**
 * Exact-source checks for the peers.dashboard gateway client.
 *
 * Run with Node's native TypeScript support (no bundler/mock framework):
 *   node --experimental-strip-types --test src/dashboard-gateway.test.ts
 *
 * The loopback case is a real socket Journey: node:http server + global fetch
 * through a transport that mirrors the Host bridge's service resolution and
 * delegated-bearer injection. It verifies the dashboard's request assembly,
 * the exact Station DTO mapping, and the revoke/uninstall actions end to end at
 * the applet boundary. The D15 token issuance/adjudication itself is proven by
 * the Station Go admin journey tests.
 */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  GatewayError,
  installPolicy,
  loadDashboard,
  mapPolicyToRow,
  revokeGrant,
  trustLabelFromTier,
  uninstallPolicy,
  PATH_INSTALL,
  PATH_OVERVIEW,
  PATH_PLUGINS,
  PATH_REVOCATIONS,
  PATH_UNINSTALL,
  type GatewayTransport,
} from './dashboard-gateway.ts';

function jsonTransport(handler: (path: string, init: { method: string; body?: unknown }) => {
  status: number;
  body: unknown;
}): GatewayTransport & { calls: Array<{ path: string; method: string; body?: unknown }> } {
  const calls: Array<{ path: string; method: string; body?: unknown }> = [];
  return {
    calls,
    async request(options) {
      calls.push({ path: options.path, method: options.method ?? 'GET', body: options.body });
      const result = handler(options.path, { method: options.method ?? 'GET', body: options.body });
      return { status: result.status, body: result.body };
    },
  };
}

test('trust tier maps numeric gateway values and fails closed', () => {
  assert.equal(trustLabelFromTier(0), 'L0-official');
  assert.equal(trustLabelFromTier(1), 'L1-verified');
  assert.equal(trustLabelFromTier(2), 'L2-community');
  assert.equal(trustLabelFromTier(3), 'L3-untrusted');
  assert.equal(trustLabelFromTier(undefined), 'L3-untrusted');
  assert.equal(trustLabelFromTier(null), 'L3-untrusted');
  assert.equal(trustLabelFromTier(9), 'L3-untrusted');
  assert.equal(trustLabelFromTier(-1), 'L3-untrusted');
  assert.equal(trustLabelFromTier('0'), 'L3-untrusted');
  assert.equal(trustLabelFromTier(1.5), 'L3-untrusted');
});

test('policy DTO projects install state, trust and consent queue', () => {
  const enabled = mapPolicyToRow({
    pluginId: 'peers.dashboard',
    pluginVersion: '0.1.0',
    installationId: 'peers.dashboard@0.1.0',
    trust: 0,
    capabilities: ['admin.overview.read', 'admin.plugins.read'],
    install: { installationId: 'inst-1', exists: true, enabled: true, consent: true },
  });
  assert.ok(enabled);
  assert.equal(enabled.state, 'enabled');
  assert.equal(enabled.trust, 'L0-official');
  assert.equal(enabled.consentPending, 0);
  assert.equal(enabled.installationId, 'inst-1');
  assert.deepEqual(enabled.capabilities, ['admin.overview.read', 'admin.plugins.read']);

  const pending = mapPolicyToRow({
    pluginId: 'peers.vocab',
    pluginVersion: '0.2.0',
    installationId: 'peers.vocab@0.2.0',
    trust: 2,
    install: { exists: true, enabled: false, consent: false },
  });
  assert.ok(pending);
  assert.equal(pending.state, 'installed');
  assert.equal(pending.trust, 'L2-community');
  assert.equal(pending.consentPending, 1);
  // Prefers the install-scoped id, then the top-level catalog key.
  assert.equal(pending.installationId, 'peers.vocab@0.2.0');

  const installScoped = mapPolicyToRow({
    pluginId: 'peers.vocab',
    pluginVersion: '0.2.0',
    installationId: 'top-level-key',
    trust: 2,
    install: { installationId: 'install-scoped', exists: true, enabled: false, consent: false },
  });
  assert.equal(installScoped?.installationId, 'install-scoped');

  const noKey = mapPolicyToRow({
    pluginId: 'peers.keyless',
    pluginVersion: '0.0.1',
    trust: 3,
    install: { exists: true, enabled: false, consent: true },
  });
  assert.equal(noKey?.installationId, undefined);

  const absent = mapPolicyToRow({
    pluginId: 'ghost',
    pluginVersion: '1.0.0',
    trust: 3,
    install: { exists: false, enabled: false, consent: false },
  });
  assert.equal(absent?.state, 'disabled');

  assert.equal(mapPolicyToRow({ pluginId: '', pluginVersion: '1' }), null);
});

test('loadDashboard fetches both admin surfaces and projects the view model', async () => {
  const transport = jsonTransport((path) => {
    if (path === PATH_OVERVIEW) {
      return {
        status: 200,
        body: {
          allowed: true,
          overview: {
            pluginCount: 3,
            enabledCount: 2,
            pendingConsentCount: 1,
            revokedTokenCount: 4,
          },
        },
      };
    }
    if (path === PATH_PLUGINS) {
      return {
        status: 200,
        body: {
          allowed: true,
          plugins: [
            {
              pluginId: 'peers.vocab', pluginVersion: '0.2.0', trust: 2,
              install: { exists: true, enabled: false, consent: false },
            },
            {
              pluginId: 'peers.dashboard', pluginVersion: '0.1.0', trust: 0,
              install: { exists: true, enabled: true, consent: true },
            },
          ],
        },
      };
    }
    return { status: 404, body: { allowed: false, code: 'not_found' } };
  });

  const result = await loadDashboard(transport);
  assert.equal(result.viewModel.canManage, true);
  assert.equal(result.overview.pluginCount, 3);
  assert.equal(result.overview.revokedTokenCount, 4);
  // Sorted by id.
  assert.deepEqual(result.viewModel.plugins.map((p) => p.id), [
    'peers.dashboard',
    'peers.vocab',
  ]);
  // Consent queue contains only the pending row.
  assert.deepEqual(result.viewModel.consentQueue.map((p) => p.id), ['peers.vocab']);
  assert.equal(transport.calls[0].path, PATH_OVERVIEW);
  assert.equal(transport.calls[1].path, PATH_PLUGINS);
  assert.ok(transport.calls.every((c) => c.method === 'GET'));
});

test('loadDashboard treats 403 and 401 as denied, other failures unavailable', async () => {
  for (const status of [401, 403]) {
    const transport = jsonTransport(() => ({
      status,
      body: { allowed: false, code: 'scope_denied', reason: 'admin scope required' },
    }));
    await assert.rejects(
      loadDashboard(transport),
      (error: unknown) =>
        error instanceof GatewayError &&
        error.kind === 'denied' &&
        error.status === status &&
        error.code === 'scope_denied',
    );
  }

  const broken = jsonTransport(() => ({
    status: 500,
    body: { allowed: false, code: 'internal' },
  }));
  await assert.rejects(
    loadDashboard(broken),
    (error: unknown) => error instanceof GatewayError && error.kind === 'unavailable',
  );
});

test('actions send the exact revoke/uninstall contracts', async () => {
  const transport = jsonTransport((path, init) => {
    if (path === PATH_REVOCATIONS) return { status: 200, body: { allowed: true, revoked: { installation: true } } };
    if (path === PATH_UNINSTALL) return { status: 200, body: { allowed: true, uninstalled: { removed: 1 } } };
    return { status: 404, body: {} };
  });

  const revoke = await revokeGrant(transport, { installationId: 'inst-1' });
  assert.equal(revoke.allowed, true);
  assert.deepEqual(transport.calls[0].body, { installationId: 'inst-1' });
  assert.equal(transport.calls[0].method, 'POST');

  const uninstall = await uninstallPolicy(transport, {
    pluginId: 'peers.vocab', pluginVersion: '0.2.0', installationId: 'inst-2',
  });
  assert.equal(uninstall.allowed, true);
  assert.deepEqual(transport.calls[1].body, {
    pluginId: 'peers.vocab', pluginVersion: '0.2.0', installationId: 'inst-2',
  });

  await assert.rejects(revokeGrant(transport, {}), /target is required/);
  await assert.rejects(uninstallPolicy(transport, { pluginId: '' }), /pluginId is required/);
});

test('installPolicy POSTs the exact /plugins/install identity contract', async () => {
  const transport = jsonTransport((path) => {
    if (path === PATH_INSTALL) {
      return {
        status: 200,
        body: {
          allowed: true,
          installed: {
            pluginId: 'peers.newtool',
            pluginVersion: '1.2.3',
            installationId: 'inst-new',
          },
        },
      };
    }
    return { status: 404, body: { allowed: false, code: 'not_found' } };
  });

  const result = await installPolicy(transport, {
    pluginId: 'peers.newtool',
    pluginVersion: '1.2.3',
    installationId: 'inst-new',
  });
  assert.equal(result.allowed, true);
  assert.equal(result.installed?.pluginId, 'peers.newtool');
  assert.equal(transport.calls[0].path, PATH_INSTALL);
  assert.equal(transport.calls[0].method, 'POST');
  assert.deepEqual(transport.calls[0].body, {
    pluginId: 'peers.newtool',
    pluginVersion: '1.2.3',
    installationId: 'inst-new',
  });

  // Optional identity fields default to empty strings, matching the
  // uninstall client; the Station performs the authoritative validation.
  await installPolicy(transport, { pluginId: 'peers.minimal' });
  assert.deepEqual(transport.calls[1].body, {
    pluginId: 'peers.minimal',
    pluginVersion: '',
    installationId: '',
  });

  await assert.rejects(installPolicy(transport, { pluginId: '' }), /pluginId is required/);
  // Fail-fast must not touch the transport.
  assert.equal(transport.calls.length, 2);
});

test('installPolicy normalizes 403 to denied with the server reason', async () => {
  const transport = jsonTransport(() => ({
    status: 403,
    body: {
      allowed: false,
      code: 'role_forbidden',
      errorCode: 7,
      reason: 'owner/admin role required for host registration',
    },
  }));

  await assert.rejects(
    installPolicy(transport, { pluginId: 'peers.newtool', pluginVersion: '1.2.3', installationId: 'i' }),
    (error: unknown) =>
      error instanceof GatewayError &&
      error.kind === 'denied' &&
      error.status === 403 &&
      error.code === 'role_forbidden' &&
      error.message === 'owner/admin role required for host registration',
  );
});

test('installPolicy normalizes 400 invalid_policy and 500 persist failures', async () => {
  const invalidPolicy = jsonTransport(() => ({
    status: 400,
    body: {
      allowed: false,
      code: 'invalid_policy',
      reason: 'pluginVersion required (<=64 chars)',
    },
  }));
  await assert.rejects(
    installPolicy(invalidPolicy, { pluginId: 'p.x', pluginVersion: '', installationId: 'i' }),
    (error: unknown) =>
      error instanceof GatewayError &&
      error.kind === 'unavailable' &&
      error.status === 400 &&
      error.code === 'invalid_policy' &&
      /pluginVersion required/.test(error.message),
  );

  const persistFailed = jsonTransport(() => ({
    status: 500,
    body: { allowed: false, code: 'policy_persist_failed', reason: 'catalog write failed' },
  }));
  await assert.rejects(
    installPolicy(persistFailed, { pluginId: 'p.x', pluginVersion: '1.0.0', installationId: 'i' }),
    (error: unknown) =>
      error instanceof GatewayError &&
      error.kind === 'unavailable' &&
      error.status === 500 &&
      error.code === 'policy_persist_failed' &&
      /catalog write failed/.test(error.message),
  );
});

// ---- Real loopback socket Journey -----------------------------------------

const received: Array<{ method: string; url: string; auth: string; body: string }> = [];
let server: http.Server;
let baseUrl: string;

before(async () => {
  server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      received.push({
        method: req.method ?? '',
        url: req.url ?? '',
        auth: req.headers.authorization ?? '',
        body: raw,
      });
      const send = (status: number, payload: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(payload));
      };
      if (req.method === 'GET' && req.url === PATH_OVERVIEW) {
        return send(200, {
          allowed: true,
          overview: {
            pluginCount: 2, enabledCount: 1, pendingConsentCount: 1, revokedTokenCount: 0,
          },
        });
      }
      if (req.method === 'GET' && req.url === PATH_PLUGINS) {
        return send(200, {
          allowed: true,
          plugins: [
            {
              pluginId: 'peers.dashboard', pluginVersion: '0.1.0', trust: 0,
              install: { installationId: 'inst-d', exists: true, enabled: true, consent: true },
            },
          ],
        });
      }
      if (req.method === 'POST' && req.url === PATH_REVOCATIONS) {
        return send(200, { allowed: true, revoked: { installation: true } });
      }
      if (req.method === 'POST' && req.url === PATH_UNINSTALL) {
        return send(200, { allowed: true, uninstalled: { pluginId: 'peers.dashboard', removed: 1 } });
      }
      return send(404, { allowed: false, code: 'not_found' });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('loopback journey: dashboard client calls the real admin gateway over HTTP', async () => {
  // Mirrors the Host bridge: resolve service id -> Station base URL and inject
  // the short-TTL delegated bearer the D15 chain issued.
  const transport: GatewayTransport = {
    async request(options) {
      const response = await fetch(`${baseUrl}${options.path}`, {
        method: options.method ?? 'GET',
        headers: {
          authorization: 'Bearer d15-delegated-token',
          'content-type': 'application/json',
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      const body = await response.json();
      return { status: response.status, body };
    },
  };

  const result = await loadDashboard(transport);
  assert.equal(result.viewModel.plugins[0].id, 'peers.dashboard');
  assert.equal(result.viewModel.plugins[0].trust, 'L0-official');

  await revokeGrant(transport, { installationId: 'inst-d' });
  await uninstallPolicy(transport, { pluginId: 'peers.dashboard', installationId: 'inst-d' });

  const getOverview = received.find((r) => r.url === PATH_OVERVIEW);
  const getPlugins = received.find((r) => r.url === PATH_PLUGINS);
  const revoke = received.find((r) => r.url === PATH_REVOCATIONS);
  const uninstall = received.find((r) => r.url === PATH_UNINSTALL);
  assert.ok(getOverview && getPlugins, 'both read surfaces hit the server');
  assert.equal(getOverview.method, 'GET');
  assert.equal(getPlugins.method, 'GET');
  assert.ok(revoke && uninstall, 'mutation endpoints hit the server');
  assert.equal(revoke.method, 'POST');
  assert.equal(uninstall.method, 'POST');
  // The Host-injected delegated bearer must be present on every call.
  for (const call of received) {
    assert.equal(call.auth, 'Bearer d15-delegated-token');
  }
  assert.deepEqual(JSON.parse(revoke.body), { installationId: 'inst-d' });
});
