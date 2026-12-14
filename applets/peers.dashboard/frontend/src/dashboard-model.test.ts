import { test } from 'node:test';
import assert from 'node:assert/strict';

import { overviewCards, projectDashboard } from './dashboard-model.ts';

const overview = {
  stationId: 'st-1',
  pluginCount: 2,
  enabledCount: 1,
  pendingConsentCount: 1,
  revokedTokenCount: 3,
};

const plugins = [
  {
    id: 'peers.z', name: 'Z', version: '1', type: 'plugin' as const,
    state: 'enabled' as const, trust: 'L0-official' as const, consentPending: 0,
  },
  {
    id: 'peers.a', name: 'A', version: '1', type: 'plugin' as const,
    state: 'installed' as const, trust: 'L2-community' as const, consentPending: 2,
  },
];

test('owner and admin can manage; member and anonymous cannot', () => {
  assert.equal(projectDashboard('owner', overview, plugins).canManage, true);
  assert.equal(projectDashboard('admin', overview, plugins).canManage, true);
  assert.equal(projectDashboard('member', overview, plugins).canManage, false);
  assert.equal(projectDashboard('anonymous', overview, plugins).canManage, false);
});

test('plugins are sorted by id and the consent queue is isolated', () => {
  const vm = projectDashboard('admin', overview, plugins);
  assert.deepEqual(vm.plugins.map((p) => p.id), ['peers.a', 'peers.z']);
  assert.deepEqual(vm.consentQueue.map((p) => p.id), ['peers.a']);
});

test('overview cards project stable labels and values', () => {
  assert.deepEqual(overviewCards(overview).map((c) => [c.key, c.value]), [
    ['plugins', 2],
    ['enabled', 1],
    ['consent', 1],
    ['revoked', 3],
  ]);
  assert.deepEqual(overviewCards(null), []);
});
