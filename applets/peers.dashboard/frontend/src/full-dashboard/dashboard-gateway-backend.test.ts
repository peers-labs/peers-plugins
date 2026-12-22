import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GatewayTransport, GatewayRequestOptions } from '../dashboard-gateway.ts';
import {
  buildActorsPath,
  createGatewayDashboardBackend,
  PATH_DASHBOARD_ACTORS,
  PATH_DASHBOARD_ACTOR_REPAIR,
  PATH_DASHBOARD_ACTIVE_SESSIONS,
  PATH_DASHBOARD_SUBSERVERS,
  PATH_DASHBOARD_SYSTEM_INFO,
  PATH_DASHBOARD_STORAGE_INFO,
  PATH_DASHBOARD_AUDIT_LOGS,
  PATH_DASHBOARD_TRANSPORT_STATS,
  PATH_DASHBOARD_RELAY_ATTACHMENTS,
  PATH_DASHBOARD_RELAY_DELETE,
  PATH_DASHBOARD_RELAY_RETRY,
  PATH_DASHBOARD_RELAY_IMPORT,
  PATH_DASHBOARD_NODES,
  PATH_DASHBOARD_OVERVIEW_STATS,
  PATH_DASHBOARD_RECENT_ACTORS,
} from './dashboard-gateway-backend.ts';
import {
  isResetConfirmationValid,
  maintenanceRemovedTotal,
  projectMaintenanceResult,
  projectSystemInfo,
  RESET_IDENTITY_CONFIRM_TOKEN,
} from './dashboard-data.ts';

function transportWith(handler: (path: string) => { status: number; body: unknown }): GatewayTransport {
  return {
    async request(options) {
      assert.equal(options.service, 'plugin-gateway');
      assert.equal(options.method, 'GET');
      return handler(options.path);
    },
  };
}

test('gateway dashboard backend unwraps stats data and clamps limits', async () => {
  const requestedPaths: string[] = [];
  const backend = createGatewayDashboardBackend(transportWith((path) => {
    requestedPaths.push(path);
    if (path === PATH_DASHBOARD_OVERVIEW_STATS) {
      return { status: 200, body: { allowed: true, data: { actors: { total: 12 } } } };
    }
    if (path.startsWith(PATH_DASHBOARD_RECENT_ACTORS)) {
      return { status: 200, body: { allowed: true, items: [{ ptid: 'p1' }] } };
    }
    return { status: 200, body: { allowed: true, items: [] } };
  }));

  const stats = await backend.getOverviewStats();
  const actors = await backend.getRecentActors(999);

  assert.deepEqual(stats, { actors: { total: 12 } });
  assert.deepEqual(actors, [{ ptid: 'p1' }]);
  assert.match(requestedPaths[1], /limit=100$/);
});

test('gateway dashboard backend rejects denied envelopes', async () => {
  const backend = createGatewayDashboardBackend(transportWith(() => ({
    status: 403,
    body: { allowed: false, code: 'role_forbidden', reason: 'admin required' },
  })));

  await assert.rejects(() => backend.getOverviewStats(), /admin required/);
});

test('buildActorsPath applies defaults, clamps paging and encodes search', () => {
  assert.equal(buildActorsPath({}), `${PATH_DASHBOARD_ACTORS}?page=1&page_size=20`);
  assert.equal(
    buildActorsPath({ page: 0, pageSize: -5, search: '   ' }),
    `${PATH_DASHBOARD_ACTORS}?page=1&page_size=20`,
  );
  assert.equal(
    buildActorsPath({ page: 3, pageSize: 999, search: 'ali ce&co' }),
    `${PATH_DASHBOARD_ACTORS}?page=3&page_size=100&search=ali%20ce%26co`,
  );
});

test('gateway dashboard backend listActors unwraps envelope data with query', async () => {
  const requestedPaths: string[] = [];
  const pageData = {
    total: 1,
    page: 2,
    items: [{ ptid: 'pt_1', preferred_username: 'alice', post_count: '4' }],
  };
  const backend = createGatewayDashboardBackend(transportWith((path) => {
    requestedPaths.push(path);
    if (path.startsWith(PATH_DASHBOARD_ACTORS)) {
      return { status: 200, body: { allowed: true, data: pageData } };
    }
    return { status: 200, body: { allowed: true, data: {} } };
  }));

  const data = await backend.listActors({ page: 2, pageSize: 20, search: 'alice' });
  assert.deepEqual(data, pageData);
  assert.equal(
    requestedPaths[0],
    `${PATH_DASHBOARD_ACTORS}?page=2&page_size=20&search=alice`,
  );
});

test('gateway dashboard backend listActors rejects denied envelopes', async () => {
  const backend = createGatewayDashboardBackend(transportWith(() => ({
    status: 403,
    body: { allowed: false, code: 'role_forbidden', reason: 'admin required' },
  })));

  await assert.rejects(() => backend.listActors({ page: 1 }), /admin required/);
});

test('gateway dashboard backend getNodesOverview unwraps data envelope', async () => {
  const nodes = { persisted: [{ peer_id: 'peer_a' }], registrations: [] };
  const requestedPaths: string[] = [];
  const backend = createGatewayDashboardBackend(transportWith((path) => {
    requestedPaths.push(path);
    if (path === PATH_DASHBOARD_NODES) {
      return { status: 200, body: { allowed: true, data: nodes } };
    }
    return { status: 200, body: { allowed: true, data: {} } };
  }));

  assert.deepEqual(await backend.getNodesOverview(), nodes);
  assert.deepEqual(requestedPaths, [PATH_DASHBOARD_NODES]);
});

function postTransport(
  respond: (options: GatewayRequestOptions) => { status: number; body: unknown },
): { transport: GatewayTransport; calls: GatewayRequestOptions[] } {
  const calls: GatewayRequestOptions[] = [];
  return {
    calls,
    transport: {
      async request(options) {
        calls.push(options);
        return respond(options);
      },
    },
  };
}

test('repairActor posts the repair tier without a confirm token and projects counts', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: {
      allowed: true,
      data: {
        ptid: 'ptid:bob',
        operation: 'repair-verification',
        identity_reset: false,
        counts: { devices: 2, sessions: 3, link_offers: 1 },
      },
    },
  }));
  const backend = createGatewayDashboardBackend(transport);

  const result = await backend.repairActor({
    ptid: 'ptid:bob',
    operation: 'repair-verification',
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].path, PATH_DASHBOARD_ACTOR_REPAIR);
  assert.deepEqual(calls[0].body, { ptid: 'ptid:bob', operation: 'repair-verification' });
  assert.equal(result.identityReset, false);
  assert.equal(result.counts.devices, 2);
  assert.equal(result.counts.sessions, 3);
  assert.equal(result.counts.linkOffers, 1);
  assert.equal(maintenanceRemovedTotal(result), 6);
});

test('repairActor forwards the reset confirmation token', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: {
      allowed: true,
      data: {
        ptid: 'ptid:bob',
        operation: 'reset-identity-keys',
        identity_reset: true,
        counts: { identity_keys: 1, signing_keys: 1 },
      },
    },
  }));
  const backend = createGatewayDashboardBackend(transport);

  const result = await backend.repairActor({
    ptid: 'ptid:bob',
    operation: 'reset-identity-keys',
    confirm: RESET_IDENTITY_CONFIRM_TOKEN,
  });

  assert.deepEqual(calls[0].body, {
    ptid: 'ptid:bob',
    operation: 'reset-identity-keys',
    confirm: RESET_IDENTITY_CONFIRM_TOKEN,
  });
  assert.equal(result.identityReset, true);
  assert.equal(result.counts.identityKeys, 1);
});

test('repairActor surfaces confirmation_required code for the UI', async () => {
  const { transport } = postTransport(() => ({
    status: 400,
    body: { allowed: false, code: 'confirmation_required', reason: 'token required' },
  }));
  const backend = createGatewayDashboardBackend(transport);

  await assert.rejects(
    () => backend.repairActor({ ptid: 'p', operation: 'reset-identity-keys' }),
    (err: unknown) => {
      assert.equal((err as { code?: string }).code, 'confirmation_required');
      return true;
    },
  );
});

test('projectMaintenanceResult coerces malformed counts to zero', () => {
  const result = projectMaintenanceResult({
    ptid: 'p',
    operation: 'unknown',
    counts: { devices: '2', sessions: -3, bogus: true },
  });
  assert.equal(result.operation, 'repair-verification');
  assert.equal(result.counts.devices, 2);
  assert.equal(result.counts.sessions, 0);
  assert.equal(maintenanceRemovedTotal(result), 2);
});

test('reset confirmation requires the exact token after trim', () => {
  assert.equal(isResetConfirmationValid('RESET-IDENTITY'), true);
  assert.equal(isResetConfirmationValid('  RESET-IDENTITY  '), true);
  assert.equal(isResetConfirmationValid('reset-identity'), false);
  assert.equal(isResetConfirmationValid('RESET-IDENTITY '), true);
  assert.equal(isResetConfirmationValid(''), false);
});

test('getActiveSessions posts the read path and unwraps items', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: {
      allowed: true,
      items: [
        { session_id: 's1', actor_ptid: 'p:bob', preferred_username: 'bob', device_type: 'desktop' },
      ],
    },
  }));
  const backend = createGatewayDashboardBackend(transport);

  const sessions = await backend.getActiveSessions(25);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].path, `${PATH_DASHBOARD_ACTIVE_SESSIONS}?limit=25`);
  assert.equal((sessions as unknown[]).length, 1);
});

test('getSubservers reads the system subservers path and unwraps items', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: { allowed: true, items: [{ name: 'chat', type: 'conversation', status: 'running' }] },
  }));
  const backend = createGatewayDashboardBackend(transport);
  const items = await backend.getSubservers();
  assert.equal(calls[0].path, PATH_DASHBOARD_SUBSERVERS);
  assert.equal((items as unknown[]).length, 1);
});

test('projectSystemInfo coerces malformed metrics and gateway unwraps data', async () => {
  const info = projectSystemInfo({
    go_version: 'go1.26',
    num_cpu: '8',
    num_goroutine: 12,
    mem_alloc_mb: 'bad',
  });
  assert.equal(info.goVersion, 'go1.26');
  assert.equal(info.numCPU, 8);
  assert.equal(info.numGoroutine, 12);
  assert.equal(info.memAllocMB, 0);

  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: { allowed: true, data: { go_version: 'go1.26' } },
  }));
  const backend = createGatewayDashboardBackend(transport);
  const data = (await backend.getSystemInfo()) as { go_version?: string };
  assert.equal(calls[0].path, PATH_DASHBOARD_SYSTEM_INFO);
  assert.equal(data.go_version, 'go1.26');
});

test('getStorageInfo reads the storage path and unwraps data envelope', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: { allowed: true, data: { driver: 'postgres', pool: { open_connections: 3 } } },
  }));
  const backend = createGatewayDashboardBackend(transport);
  const data = (await backend.getStorageInfo()) as { driver?: string };
  assert.equal(calls[0].path, PATH_DASHBOARD_STORAGE_INFO);
  assert.equal(data.driver, 'postgres');
});

test('getAuditLogs sends bounded pagination and returns the page envelope', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: { allowed: true, items: [{ id: 1 }], total: 7, page: 2 },
  }));
  const backend = createGatewayDashboardBackend(transport);
  const envelope = (await backend.getAuditLogs(2, 30)) as { total?: number };
  assert.match(calls[0].path, new RegExp(`^${PATH_DASHBOARD_AUDIT_LOGS}\\?page=2&page_size=30$`));
  assert.equal(envelope.total, 7);

  const clamped = createGatewayDashboardBackend(transport);
  await clamped.getAuditLogs(0, 9999);
  assert.match(calls[1].path, /page=1&page_size=100/);
});

test('getFriendChatStats reads the transport path and unwraps data', async () => {
  const { transport, calls } = postTransport(() => ({
    status: 200,
    body: { allowed: true, data: { sessions: 4, messages: 99 } },
  }));
  const backend = createGatewayDashboardBackend(transport);
  const data = (await backend.getFriendChatStats()) as { sessions?: number };
  assert.equal(calls[0].path, PATH_DASHBOARD_TRANSPORT_STATS);
  assert.equal(data.sessions, 4);
});

test('relay list and lifecycle commands use the relay paths', async () => {
  const { transport, calls } = postTransport((req) => {
    if (req.path === PATH_DASHBOARD_RELAY_ATTACHMENTS) {
      return { status: 200, body: { allowed: true, items: [{ relay_peer_id: 'r1' }] } };
    }
    return { status: 200, body: { allowed: true, data: { relay_peer_id: 'r1', state: 'ok' } } };
  });
  const backend = createGatewayDashboardBackend(transport);

  const items = (await backend.listRelayAttachments()) as Array<{ relay_peer_id: string }>;
  assert.equal(calls[0].path, PATH_DASHBOARD_RELAY_ATTACHMENTS);
  assert.equal(items[0].relay_peer_id, 'r1');

  await backend.importRelayAttachment({ relay_peer_id: 'r2' });
  assert.equal(calls[1].path, PATH_DASHBOARD_RELAY_IMPORT);

  await backend.deleteRelayAttachment('r1');
  assert.equal(calls[2].path, PATH_DASHBOARD_RELAY_DELETE);

  await backend.retryRelayAttachment('r1');
  assert.equal(calls[3].path, PATH_DASHBOARD_RELAY_RETRY);
});
