import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DASHBOARD_ROUTE_CATALOG } from './route-catalog.ts';
import {
  asCount,
  projectActorDetailPage,
  projectActorDetailRows,
  projectActorRows,
  projectAuditLogRows,
  projectNodesOverview,
  projectOverview,
  projectStorageInfo,
  projectAuditLogPage,
  projectFriendChatStats,
  projectRelayAttachments,
  projectRelayMutation,
  projectAccessPolicy,
  projectInviteCodes,
  projectAdmins,
  projectFederations,
  projectMemberStations,
  projectAIProviders,
  parseContextWindow,
  parseQuotaBytes,
  parseTTLDays,
  isNonNegativeWholeNumber,
  validateOSSBucketName,
  OSS_BUCKET_NAME_MAX_LENGTH,
  OSS_BUCKET_VISIBILITY_OPTIONS,
  projectOSSBuckets,
  projectOSSUsage,
  projectOSSAudit,
  splitListField,
} from './dashboard-data.ts';

const EXPECTED_ROUTE_IDS = [
  'overview',
  'actors',
  'sessions',
  'nodes',
  'subservers',
  'storage',
  'oss',
  'security',
  'system',
  'logs',
  'transport',
  'relay-attachments',
  'access-gates',
  'ai',
  'federation',
] as const;

test('route catalog registers exactly the 15 web routes with unique ids', () => {
  assert.equal(DASHBOARD_ROUTE_CATALOG.length, 15);

  const ids = DASHBOARD_ROUTE_CATALOG.map((entry) => entry.id);
  assert.deepEqual(ids, [...EXPECTED_ROUTE_IDS]);
  assert.equal(new Set(ids).size, 15);

  for (const entry of DASHBOARD_ROUTE_CATALOG) {
    assert.equal(typeof entry.englishLabel, 'string');
    assert.ok(entry.englishLabel.length > 0, `${entry.id} needs an English label`);
    assert.equal(typeof entry.chineseLabel, 'string');
    assert.ok(entry.chineseLabel.length > 0, `${entry.id} needs a Chinese label`);
    assert.match(entry.sourcePage, /^pages\/.+\.tsx$/);
    assert.ok(entry.primaryApiModules.length > 0, `${entry.id} needs API modules`);
    assert.ok(entry.lynxUiComponentsNeeded.length > 0, `${entry.id} needs Lynx components`);
    assert.ok(
      ['simple', 'table', 'form', 'chart', 'mixed'].includes(entry.complexity),
      `${entry.id} has invalid complexity`,
    );
    assert.ok(
      ['shell', 'data-wired', 'pending'].includes(entry.migrationStatus),
      `${entry.id} has invalid migration status`,
    );
  }

  const overview = DASHBOARD_ROUTE_CATALOG.find((entry) => entry.id === 'overview');
  assert.ok(overview);
  assert.equal(overview?.migrationStatus, 'data-wired');
  assert.deepEqual(overview?.primaryApiModules, ['api/overview.ts']);

  const actors = DASHBOARD_ROUTE_CATALOG.find((entry) => entry.id === 'actors');
  assert.ok(actors);
  assert.equal(actors?.migrationStatus, 'data-wired');

  const nodes = DASHBOARD_ROUTE_CATALOG.find((entry) => entry.id === 'nodes');
  assert.ok(nodes);
  assert.equal(nodes?.migrationStatus, 'data-wired');
});

test('asCount coerces numeric strings and fails safe on malformed values', () => {
  assert.equal(asCount(12), 12);
  assert.equal(asCount('12'), 12);
  assert.equal(asCount(' 7 '), 7);
  assert.equal(asCount(2.9), 2);
  assert.equal(asCount('2.9'), 2);
  assert.equal(asCount(''), 0);
  assert.equal(asCount('abc'), 0);
  assert.equal(asCount(null), 0);
  assert.equal(asCount(undefined), 0);
  assert.equal(asCount(true), 0);
  assert.equal(asCount(-3), 0);
  assert.equal(asCount('-3'), 0);
  assert.equal(asCount(Number.NaN), 0);
  assert.equal(asCount(Number.POSITIVE_INFINITY), 0);
});

test('projectOverview fills zeros and empty strings for missing input', () => {
  const projected = projectOverview(undefined);
  assert.deepEqual(projected, {
    actorsTotal: 0,
    actorsActive: 0,
    actorsNewToday: 0,
    actorsNewThisWeek: 0,
    nodesRegistered: 0,
    subServersTotal: 0,
    subServersRunning: 0,
    subServersStopped: 0,
    postsTotal: 0,
    commentsTotal: 0,
    likesTotal: 0,
    followsTotal: 0,
    postsToday: 0,
    startedAt: '',
    goVersion: '',
    listenAddr: '',
  });

  assert.equal(projectOverview(null).actorsTotal, 0);
  assert.equal(projectOverview({}).nodesRegistered, 0);
  assert.equal(projectOverview({ actors: null }).actorsActive, 0);
  assert.equal(projectOverview({ actors: { total: 'x' } }).actorsTotal, 0);
});

test('projectOverview reads nested numeric strings from the web DTO', () => {
  const projected = projectOverview({
    actors: { total: '120', active: '34', new_today: '2', new_this_week: '9' },
    nodes: { registered: '18' },
    sub_servers: { total: '5', running: '4', stopped: '1' },
    social: {
      total_posts: '300',
      total_comments: '410',
      total_likes: '900',
      total_follows: '55',
      posts_today: '6',
    },
    system: {
      started_at: '2026-12-20T08:00:00Z',
      go_version: 'go1.25',
      listen_addr: ':8080',
    },
  });

  assert.equal(projected.actorsTotal, 120);
  assert.equal(projected.actorsActive, 34);
  assert.equal(projected.actorsNewToday, 2);
  assert.equal(projected.actorsNewThisWeek, 9);
  assert.equal(projected.nodesRegistered, 18);
  assert.equal(projected.subServersTotal, 5);
  assert.equal(projected.subServersRunning, 4);
  assert.equal(projected.subServersStopped, 1);
  assert.equal(projected.postsTotal, 300);
  assert.equal(projected.commentsTotal, 410);
  assert.equal(projected.likesTotal, 900);
  assert.equal(projected.followsTotal, 55);
  assert.equal(projected.postsToday, 6);
  assert.equal(projected.startedAt, '2026-12-20T08:00:00Z');
  assert.equal(projected.goVersion, 'go1.25');
  assert.equal(projected.listenAddr, ':8080');
});

test('projectActorRows handles empty arrays, envelopes and missing fields', () => {
  assert.deepEqual(projectActorRows([]), []);
  assert.deepEqual(projectActorRows({ items: [] }), []);
  assert.deepEqual(projectActorRows(undefined), []);
  assert.deepEqual(projectActorRows(null), []);
  assert.deepEqual(projectActorRows('not-a-payload'), []);

  const rows = projectActorRows([
    {
      ptid: 'pt_1',
      preferred_username: 'alice',
      name: 'Alice',
      email: 'alice@example.com',
      summary: 'builder',
      avatar_url: 'https://example.com/a.png',
      created_at: '2026-12-01T00:00:00Z',
    },
    { ptid: 'pt_2', preferred_username: 'bob' },
    { name: 'Nameless' },
    null,
    'garbage',
  ]);

  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {
    ptid: 'pt_1',
    username: 'alice',
    name: 'Alice',
    displayName: 'Alice',
    email: 'alice@example.com',
    summary: 'builder',
    avatarUrl: 'https://example.com/a.png',
    createdAt: '2026-12-01T00:00:00Z',
  });
  assert.equal(rows[1].displayName, 'bob');
  assert.equal(rows[1].email, '');
  assert.equal(rows[2].ptid, '');
  assert.equal(rows[2].displayName, 'Nameless');

  const enveloped = projectActorRows({ items: [{ ptid: 'pt_9', preferred_username: 'carol' }] });
  assert.equal(enveloped.length, 1);
  assert.equal(enveloped[0].displayName, 'carol');
});

test('projectAuditLogRows normalizes ids and drops malformed entries', () => {
  const logs = projectAuditLogRows({
    items: [
      { id: 7, username: 'owner', action: 'actor.revoke', resource: 'pt_2', created_at: 't1' },
      { action: 'login' },
      42,
    ],
  });
  assert.equal(logs.length, 2);
  assert.equal(logs[0].id, '7');
  assert.equal(logs[0].username, 'owner');
  assert.equal(logs[0].action, 'actor.revoke');
  assert.equal(logs[0].resource, 'pt_2');
  assert.equal(logs[1].id, '');
  assert.equal(logs[1].action, 'login');
});

test('projectActorDetailRows maps ActorDetail fields and coerces string counters', () => {
  assert.deepEqual(projectActorDetailRows([]), []);
  assert.deepEqual(projectActorDetailRows(undefined), []);
  assert.deepEqual(projectActorDetailRows({ items: null }), []);
  assert.deepEqual(projectActorDetailRows('nope'), []);

  const rows = projectActorDetailRows([
    {
      ptid: 'pt_10',
      preferred_username: 'dave',
      name: 'Dave',
      email: 'dave@example.com',
      summary: 'federation builder',
      avatar_url: 'https://example.com/d.png',
      status: 'active',
      created_at: '2026-11-01T00:00:00Z',
      last_login_at: '2026-12-19T03:04:05Z',
      post_count: '128',
      follower_count: 42,
      following_count: '7',
      session_count: '3',
    },
    {
      ptid: 'pt_11',
      preferred_username: 'erin',
      status: 'suspended',
      post_count: 'bad',
      follower_count: null,
    },
    null,
    42,
  ]);

  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    ptid: 'pt_10',
    username: 'dave',
    name: 'Dave',
    displayName: 'Dave',
    email: 'dave@example.com',
    summary: 'federation builder',
    avatarUrl: 'https://example.com/d.png',
    status: 'active',
    createdAt: '2026-11-01T00:00:00Z',
    lastLoginAt: '2026-12-19T03:04:05Z',
    postCount: 128,
    followerCount: 42,
    followingCount: 7,
    sessionCount: 3,
  });
  assert.equal(rows[1].displayName, 'erin');
  assert.equal(rows[1].status, 'suspended');
  assert.equal(rows[1].lastLoginAt, '');
  assert.equal(rows[1].postCount, 0);
  assert.equal(rows[1].followerCount, 0);
  assert.equal(rows[1].followingCount, 0);
  assert.equal(rows[1].sessionCount, 0);

  const enveloped = projectActorDetailRows({
    items: [{ ptid: 'pt_12', preferred_username: 'frank', follower_count: '9' }],
  });
  assert.equal(enveloped.length, 1);
  assert.equal(enveloped[0].followerCount, 9);
});

test('projectActorDetailPage reads total/page/items and defaults a bad page to 1', () => {
  const page = projectActorDetailPage({
    total: '57',
    page: '3',
    items: [{ ptid: 'pt_1', preferred_username: 'alice' }],
  });
  assert.equal(page.total, 57);
  assert.equal(page.page, 3);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].username, 'alice');

  const empty = projectActorDetailPage(undefined);
  assert.deepEqual(empty, { total: 0, page: 1, items: [] });

  const malformedPage = projectActorDetailPage({ total: -5, page: 0, items: 'x' });
  assert.equal(malformedPage.total, 0);
  assert.equal(malformedPage.page, 1);
  assert.deepEqual(malformedPage.items, []);
});

test('projectNodesOverview normalizes persisted peers and registry registrations', () => {
  assert.deepEqual(projectNodesOverview(undefined), { persisted: [], registrations: [] });
  assert.deepEqual(projectNodesOverview(null), { persisted: [], registrations: [] });
  assert.deepEqual(projectNodesOverview('bad'), { persisted: [], registrations: [] });

  const overview = projectNodesOverview({
    persisted: [
      {
        id: '7',
        peer_id: 'peer_a',
        name: 'Node A',
        version: '1.2.3',
        addresses: [
          { type: 'http', addr: '/ip4/127.0.0.1/tcp/18280' },
          { type: 'stun', addr: 'stun:example:3478' },
          { type: 'bad' },
        ],
        created_at: 't0',
        updated_at: 't1',
      },
      { id: 8, name: 'No peer id' },
      { addresses: [] },
      null,
    ],
    registrations: [
      {
        id: 'reg_1',
        name: 'dashboard',
        type: 'component',
        namespaces: ['station', 7, '', null],
        addresses: ['/tcp/1', 42, ''],
        ttl_seconds: '30',
        metadata: { region: 'corp', empty: '' },
      },
      { name: 'Nameless registration' },
      { namespaces: ['drop-without-id'] },
      null,
    ],
  });

  assert.equal(overview.persisted.length, 2);
  assert.deepEqual(overview.persisted[0], {
    id: 7,
    peerId: 'peer_a',
    name: 'Node A',
    version: '1.2.3',
    addresses: [
      { type: 'http', address: '/ip4/127.0.0.1/tcp/18280' },
      { type: 'stun', address: 'stun:example:3478' },
    ],
    createdAt: 't0',
    updatedAt: 't1',
  });
  assert.equal(overview.persisted[1].id, 8);
  assert.equal(overview.persisted[1].peerId, '');

  assert.equal(overview.registrations.length, 2);
  assert.deepEqual(overview.registrations[0], {
    id: 'reg_1',
    name: 'dashboard',
    type: 'component',
    namespaces: ['station', '7'],
    addresses: ['/tcp/1', '42'],
    ttlSeconds: 30,
    metadata: [{ key: 'region', value: 'corp' }],
  });
  assert.equal(overview.registrations[1].name, 'Nameless registration');
  assert.equal(overview.registrations[1].id, '');
});

test('projectStorageInfo maps pool stats and table counts', () => {
  const projected = projectStorageInfo({
    driver: 'postgres',
    pool: {
      max_open_connections: 25,
      open_connections: '4',
      in_use: 2,
      idle: 2,
      wait_count: 7,
      wait_duration_ms: 13,
    },
    tables: [
      { group: 'public', table: 'actors', rows: 120 },
      { table: 'sessions', rows: '33' },
      { group: 'public', table: 'broken', rows: 0, error: 'permission denied' },
      { rows: 9 },
    ],
  });

  assert.equal(projected.driver, 'postgres');
  assert.deepEqual(projected.pool, {
    maxOpen: 25,
    open: 4,
    inUse: 2,
    idle: 2,
    waitCount: 7,
    waitDurationMS: 13,
  });
  assert.equal(projected.tables.length, 3);
  assert.deepEqual(projected.tables[0], {
    group: 'public',
    table: 'actors',
    rows: 120,
    error: '',
  });
  assert.equal(projected.tables[1].table, 'sessions');
  assert.equal(projected.tables[1].rows, 33);
  assert.equal(projected.tables[2].error, 'permission denied');
});

test('projectStorageInfo fails safe on missing or malformed payload', () => {
  assert.deepEqual(projectStorageInfo(undefined), {
    driver: '',
    pool: null,
    tables: [],
  });
  assert.equal(projectStorageInfo({ pool: 'nope', tables: 'x' }).pool, null);
  assert.deepEqual(projectStorageInfo({ tables: [null, 'x', {}] }).tables, []);
});

test('projectAuditLogPage maps snake_case fields and pagination', () => {
  const page = projectAuditLogPage({
    allowed: true,
    total: '42',
    page: '3',
    items: [
      {
        id: 9, username: 'admin', action: 'actor.repair', resource: 'actors',
        detail: 'purge keys', ip_address: '10.1.2.3', user_agent: 'curl/8',
        created_at: '2026-12-22T10:00:00Z',
      },
    ],
  });
  assert.equal(page.total, 42);
  assert.equal(page.page, 3);
  assert.equal(page.items.length, 1);
  assert.deepEqual(
    {
      id: page.items[0].id,
      ip: page.items[0].ipAddress,
      ua: page.items[0].userAgent,
      detail: page.items[0].detail,
    },
    { id: '9', ip: '10.1.2.3', ua: 'curl/8', detail: 'purge keys' },
  );
});

test('projectAuditLogPage defaults missing page to 1 and empty items', () => {
  assert.deepEqual(projectAuditLogPage(undefined), { items: [], total: 0, page: 1 });
});

test('projectFriendChatStats maps snake_case counters and fails safe', () => {
  assert.deepEqual(
    projectFriendChatStats({
      sessions: '3', messages: 42, friend_requests: '1', outbox: 0,
      attachments: 2, updated_at: '2026-12-22T10:00:00Z',
    }),
    {
      sessions: 3, messages: 42, friendRequests: 1, outbox: 0,
      attachments: 2, updatedAt: '2026-12-22T10:00:00Z',
    },
  );
  assert.deepEqual(projectFriendChatStats(undefined), {
    sessions: 0, messages: 0, friendRequests: 0, outbox: 0, attachments: 0, updatedAt: '',
  });
});

test('projectRelayAttachments maps snake_case rows and drops id-less entries', () => {
  const rows = projectRelayAttachments({
    items: [
      {
        relay_peer_id: 'relay-1', label: 'Home', state: 'ready', enabled: true,
        cleanup_pending: false, control_origin: 'peer',
        dial_addresses: ['/ip4/127.0.0.1/tcp/1'], last_error: '',
        created_at: 't0', updated_at: 't1',
      },
      { state: 'ready' },
    ],
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].relayPeerId, 'relay-1');
  assert.equal(rows[0].label, 'Home');
  assert.equal(rows[0].enabled, true);
  assert.deepEqual(rows[0].dialAddresses, ['/ip4/127.0.0.1/tcp/1']);
});

test('projectRelayMutation reads data envelope', () => {
  assert.deepEqual(projectRelayMutation({ relay_peer_id: 'r9', state: 'deleted' }), {
    relayPeerId: 'r9',
    state: 'deleted',
  });
});

test('splitListField accepts comma/newline/semicolon separators', () => {
  assert.deepEqual(splitListField('a@x.com, b@y.com\nc@z.com; d'), [
    'a@x.com', 'b@y.com', 'c@z.com', 'd',
  ]);
  assert.deepEqual(splitListField('  '), []);
});

test('projectAccessPolicy maps snake_case and defaults mode to open', () => {
  const policy = projectAccessPolicy({
    mode: 'invite_only',
    allowed_emails: ['a@x.com'],
    allowed_usernames: ['alice'],
    allowed_actor_ptids: ['ptid:1'],
    enabled_gates: ['invite_code'],
    self_service_invite: true,
    device_approval_enabled: false,
    device_approval_max_devices: '3',
    updated_by: 'admin',
  });
  assert.equal(policy.mode, 'invite_only');
  assert.deepEqual(policy.allowedEmails, ['a@x.com']);
  assert.equal(policy.selfServiceInvite, true);
  assert.equal(policy.deviceApprovalMaxDevices, 3);
  assert.equal(projectAccessPolicy({}).mode, 'open');
});

test('projectInviteCodes maps rows and drops empty entries', () => {
  const codes = projectInviteCodes({
    items: [
      { id: 'ic1', code: 'INV1', max_uses: 5, used_count: 2, revoked: false },
      { code: '', id: '' },
    ],
  });
  assert.equal(codes.length, 1);
  assert.equal(codes[0].code, 'INV1');
  assert.equal(codes[0].maxUses, 5);
  assert.equal(codes[0].usedCount, 2);
});

test('projectAdmins maps rows and never exposes password hash', () => {
  const admins = projectAdmins({
    items: [
      {
        id: 1, username: 'root', display_name: 'Root', role: 'admin',
        is_super_user: true, disabled: false, last_login_at: 't1', created_at: 't0',
        password_hash: 'secret-hash',
      },
      { id: 2 },
    ],
  });
  assert.equal(admins.length, 1);
  assert.equal(admins[0].id, 1);
  assert.equal(admins[0].username, 'root');
  assert.equal(admins[0].isSuperUser, true);
  assert.equal((admins[0] as unknown as Record<string, unknown>).passwordHash, undefined);
});

test('projectFederations maps snake_case and capability flags', () => {
  const feds = projectFederations({
    items: [
      {
        federation_id: 'f1', name: 'Ops', status: 'active', member_station_count: 3,
        head_seq: 42, my_role: 'owner', capability: { can_leave: false, can_archive: true },
      },
      { name: 'no-id' },
    ],
  });
  assert.equal(feds.length, 1);
  assert.equal(feds[0].federationId, 'f1');
  assert.equal(feds[0].memberStationCount, 3);
  assert.equal(feds[0].headSeq, '42');
  assert.equal(feds[0].canArchive, true);
  assert.equal(feds[0].canLeave, false);
});

test('projectMemberStations maps rows and drops id-less entries', () => {
  const stations = projectMemberStations({
    items: [
      { station_peer_id: 'p1', station_name: 'A', status: 'online', sync_status: 'synced' },
      { station_name: 'no-id' },
    ],
  });
  assert.equal(stations.length, 1);
  assert.equal(stations[0].stationPeerId, 'p1');
  assert.equal(stations[0].syncStatus, 'synced');
});

test('projectAIProviders maps models and credential status', () => {
  const providers = projectAIProviders({
    items: [
      {
        id: 'openai', name: 'OpenAI', enabled: true, builtin: true, protocol: 'openai',
        runtime_kind: 'cloud', base_url: 'https://api.example',
        credential_status: { status: 'configured' },
        models: [{ id: 'gpt-1', name: 'GPT One' }, 'legacy-model'],
      },
      { name: 'no-id' },
    ],
  });
  assert.equal(providers.length, 1);
  assert.equal(providers[0].id, 'openai');
  assert.equal(providers[0].credentialStatus, 'configured');
  assert.equal(providers[0].modelCount, 2);
  assert.equal(providers[0].models[1].id, 'legacy-model');
  assert.equal(projectAIProviders({}).length, 0);
});

test('parseContextWindow fails safe for the create-model editor', () => {
  assert.equal(parseContextWindow(''), 0);
  assert.equal(parseContextWindow('   '), 0);
  assert.equal(parseContextWindow('128000'), 128000);
  assert.equal(parseContextWindow(' 32768 '), 32768);
  assert.equal(parseContextWindow('128000.9'), 128000);
  assert.equal(parseContextWindow('0'), 0);
  assert.equal(parseContextWindow('-1'), 0);
  assert.equal(parseContextWindow('abc'), 0);
  assert.equal(parseContextWindow('NaN'), 0);
});

test('projectOSSBuckets maps storage fields', () => {
  const buckets = projectOSSBuckets({
    items: [
      { id: 'b1', name: 'assets', kind: 'user', default_visibility: 'private', used_bytes: 1024, file_count: 4, ttl_days: 30 },
      { name: 'no-id' },
    ],
  });
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].id, 'b1');
  assert.equal(buckets[0].visibility, 'private');
  assert.equal(buckets[0].usedBytes, 1024);
});

test('projectOSSUsage and projectOSSAudit', () => {
  assert.deepEqual(projectOSSUsage({ total_bytes: 9, total_files: 2, bucket_count: 1 }), {
    totalBytes: 9, totalFiles: 2, bucketCount: 1,
  });
  const audit = projectOSSAudit({
    items: [{ id: 1, action: 'upload', file_key: 'a.png', outcome: 'ok', size_bytes: 5 }],
  });
  assert.equal(audit.length, 1);
  assert.equal(audit[0].fileKey, 'a.png');
  assert.equal(projectOSSAudit({ items: [{ id: 2 }] }).length, 0);
});

test('validateOSSBucketName mirrors the Station name rules', () => {
  assert.equal(validateOSSBucketName('assets'), '');
  assert.equal(validateOSSBucketName('  assets  '), '');
  assert.match(validateOSSBucketName(''), /required/);
  assert.match(validateOSSBucketName('   '), /required/);
  assert.equal(validateOSSBucketName('a'.repeat(OSS_BUCKET_NAME_MAX_LENGTH)), '');
  assert.match(validateOSSBucketName('a'.repeat(OSS_BUCKET_NAME_MAX_LENGTH + 1)), /120/);
});

test('OSS visibility options are exactly the server whitelist', () => {
  assert.deepEqual([...OSS_BUCKET_VISIBILITY_OPTIONS], ['public', 'chat', 'private']);
});

test('parseQuotaBytes fails safe for the quota editor', () => {
  assert.equal(parseQuotaBytes(''), 0);
  assert.equal(parseQuotaBytes('   '), 0);
  assert.equal(parseQuotaBytes('1073741824'), 1073741824);
  assert.equal(parseQuotaBytes(' 2048 '), 2048);
  assert.equal(parseQuotaBytes('1024.9'), 1024);
  assert.equal(parseQuotaBytes('0'), 0);
  assert.equal(parseQuotaBytes('-1'), 0);
  assert.equal(parseQuotaBytes('abc'), 0);
  assert.equal(parseQuotaBytes('NaN'), 0);
});

test('parseTTLDays fails safe for the TTL editor', () => {
  assert.equal(parseTTLDays(''), 0);
  assert.equal(parseTTLDays('30'), 30);
  assert.equal(parseTTLDays(' 7 '), 7);
  assert.equal(parseTTLDays('30.5'), 30);
  assert.equal(parseTTLDays('-2'), 0);
  assert.equal(parseTTLDays('soon'), 0);
});

test('isNonNegativeWholeNumber accepts only plain non-negative integers', () => {
  assert.equal(isNonNegativeWholeNumber('0'), true);
  assert.equal(isNonNegativeWholeNumber(' 12 '), true);
  assert.equal(isNonNegativeWholeNumber(''), false);
  assert.equal(isNonNegativeWholeNumber('12.5'), false);
  assert.equal(isNonNegativeWholeNumber('-1'), false);
  assert.equal(isNonNegativeWholeNumber('1e3'), false);
  assert.equal(isNonNegativeWholeNumber('abc'), false);
});
