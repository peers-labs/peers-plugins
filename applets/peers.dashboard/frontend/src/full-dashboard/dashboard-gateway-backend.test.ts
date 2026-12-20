import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { GatewayTransport } from '../dashboard-gateway.ts';
import {
  createGatewayDashboardBackend,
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
