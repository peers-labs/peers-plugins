import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GatewayTransport } from '../dashboard-gateway.ts';
import {
  buildActorsPath,
  createGatewayDashboardBackend,
  PATH_DASHBOARD_ACTORS,
  PATH_DASHBOARD_NODES,
  PATH_DASHBOARD_OVERVIEW_STATS,
  PATH_DASHBOARD_RECENT_ACTORS,
} from './dashboard-gateway-backend.ts';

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
