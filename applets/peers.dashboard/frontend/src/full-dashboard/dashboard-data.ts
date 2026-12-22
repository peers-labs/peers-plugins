/**
 * Framework-free data contract and pure projections for the Lynx Dashboard.
 *
 * This module must stay free of React/Lynx imports so node:test can exercise
 * the projections directly. A {@link DashboardBackend} adapter owns transport
 * (Station host bridge, loopback HTTP in tests, or a future dashboard-api
 * capability); the UI never fetches and never parses wire JSON itself.
 *
 * The projections accept `unknown` because backend payloads cross a process /
 * host bridge boundary. Missing fields, string-encoded numbers, `null`, and
 * malformed values collapse to safe zero/empty defaults instead of producing
 * `NaN` or rendering `undefined`.
 */

export interface ActorListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

/**
 * Privileged actor maintenance tiers mirrored from the Station
 * `dashboard/application` service. `repair-verification` clears stale device /
 * session / link / recovery verification state while preserving the identity
 * keys; `reset-identity-keys` additionally purges key material and requires
 * {@link RESET_IDENTITY_CONFIRM_TOKEN}.
 */
export type ActorMaintenanceOperation = 'repair-verification' | 'reset-identity-keys';

/** Literal the admin must echo to authorise the high-risk key reset. */
export const RESET_IDENTITY_CONFIRM_TOKEN = 'RESET-IDENTITY';

export interface ActorMaintenanceCounts {
  sessions: number;
  devices: number;
  linkOffers: number;
  linkClaims: number;
  recoveryHeads: number;
  recoveryRevisions: number;
  identityKeys: number;
  signingKeys: number;
}

export interface ActorMaintenanceResult {
  ptid: string;
  operation: ActorMaintenanceOperation;
  identityReset: boolean;
  counts: ActorMaintenanceCounts;
}

export interface ActorRepairRequest {
  ptid: string;
  operation: ActorMaintenanceOperation;
  confirm?: string;
}

export interface DashboardBackend {
  getOverviewStats(): Promise<unknown>;
  getRecentActors(limit?: number): Promise<unknown>;
  getRecentAuditLogs(limit?: number): Promise<unknown>;
  listActors(query: ActorListQuery): Promise<unknown>;
  getNodesOverview(): Promise<unknown>;
  getActiveSessions(limit?: number): Promise<unknown>;
  getSubservers(): Promise<unknown>;
  getSystemInfo(): Promise<unknown>;
  getStorageInfo(): Promise<unknown>;
  getAuditLogs(page?: number, pageSize?: number): Promise<unknown>;
  getFriendChatStats(): Promise<unknown>;
  listRelayAttachments(): Promise<unknown>;
  importRelayAttachment(invitation: unknown): Promise<RelayMutationResult>;
  deleteRelayAttachment(relayPeerId: string): Promise<RelayMutationResult>;
  retryRelayAttachment(relayPeerId: string): Promise<RelayMutationResult>;
  getAccessPolicy(): Promise<unknown>;
  updateAccessPolicy(input: AccessPolicyInput): Promise<unknown>;
  listInviteCodes(includeRevoked?: boolean): Promise<unknown>;
  createInviteCode(request: InviteCodeCreateRequest): Promise<unknown>;
  revokeInviteCode(id: string): Promise<unknown>;
  listAdmins(): Promise<unknown>;
  createAdmin(request: AdminCreateRequest): Promise<unknown>;
  setAdminEnabled(id: number, enabled: boolean): Promise<unknown>;
  deleteAdmin(id: number): Promise<unknown>;
  listFederations(): Promise<unknown>;
  listFederationStations(federationId: string): Promise<unknown>;
  createFederation(name: string, description: string): Promise<unknown>;
  joinFederation(federationId: string, endpoint: string): Promise<unknown>;
  leaveFederation(federationId: string): Promise<unknown>;
  deleteFederation(federationId: string): Promise<unknown>;
  listAIProviders(): Promise<unknown>;
  createAIProvider(request: AIProviderCreateRequest): Promise<unknown>;
  updateAIProvider(request: AIProviderUpdateRequest): Promise<unknown>;
  deleteAIProvider(providerId: string): Promise<unknown>;
  setAICredential(request: AICredentialSetRequest): Promise<unknown>;
  deleteAICredential(providerId: string): Promise<unknown>;
  createAIModel(request: AIModelCreateRequest): Promise<unknown>;
  setAIProviderPolicy(request: AIProviderPolicyRequest): Promise<unknown>;
  setAIProviderAccess(request: AIProviderAccessRequest): Promise<unknown>;
  listOSSBuckets(): Promise<unknown>;
  createOSSBucket(request: OSSBucketCreateRequest): Promise<unknown>;
  deleteOSSBucket(id: string, force?: boolean): Promise<unknown>;
  getOSSUsage(): Promise<unknown>;
  listOSSAudit(page?: number, pageSize?: number): Promise<unknown>;
  repairActor(request: ActorRepairRequest): Promise<ActorMaintenanceResult>;
}

/** Create-invite-code request fields. */
export interface InviteCodeCreateRequest {
  code?: string;
  note?: string;
  maxUses?: number;
  expiresAt?: string;
}

export interface OverviewProjection {
  actorsTotal: number;
  actorsActive: number;
  actorsNewToday: number;
  actorsNewThisWeek: number;
  nodesRegistered: number;
  subServersTotal: number;
  subServersRunning: number;
  subServersStopped: number;
  postsTotal: number;
  commentsTotal: number;
  likesTotal: number;
  followsTotal: number;
  postsToday: number;
  startedAt: string;
  goVersion: string;
  listenAddr: string;
}

export interface ActorRowProjection {
  ptid: string;
  username: string;
  name: string;
  displayName: string;
  email: string;
  summary: string;
  avatarUrl: string;
  createdAt: string;
}

/**
 * Row projection for the paginated Actors route, mirroring the Station
 * `domain.ActorDetail` DTO. All counters are coerced through {@link asCount}
 * so string-encoded int64 values and malformed payloads never reach the UI as
 * `NaN`.
 */
export interface ActorDetailProjection {
  ptid: string;
  username: string;
  name: string;
  displayName: string;
  email: string;
  summary: string;
  avatarUrl: string;
  status: string;
  createdAt: string;
  lastLoginAt: string;
  postCount: number;
  followerCount: number;
  followingCount: number;
  sessionCount: number;
}

/** Projection of the Station `ActorListResult` envelope data. */
export interface ActorDetailPageProjection {
  total: number;
  page: number;
  items: ActorDetailProjection[];
}

export interface AuditLogRowProjection {
  id: string;
  username: string;
  action: string;
  resource: string;
  detail: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

/** One paginated audit-log page for the Logs route. */
export interface AuditLogPageProjection {
  items: AuditLogRowProjection[];
  total: number;
  page: number;
}

/** Friend-chat transport counters for the Transport route. */
export interface FriendChatStatsProjection {
  sessions: number;
  messages: number;
  friendRequests: number;
  outbox: number;
  attachments: number;
  updatedAt: string;
}

/** One Relay attachment row for the Relay Attachments route. */
export interface RelayAttachmentProjection {
  relayPeerId: string;
  label: string;
  state: string;
  enabled: boolean;
  cleanupPending: boolean;
  controlOrigin: string;
  dialAddresses: string[];
  lastError: string;
  createdAt: string;
  updatedAt: string;
}

/** Result of a Relay lifecycle mutation. */
export interface RelayMutationResult {
  relayPeerId: string;
  state: string;
}

/** Access policy projection for the Access Gates route. */
export interface AccessPolicyProjection {
  mode: string;
  allowedEmails: string[];
  allowedUsernames: string[];
  allowedActorPtids: string[];
  enabledGates: string[];
  selfServiceInvite: boolean;
  deviceApprovalEnabled: boolean;
  deviceApprovalMaxDevices: number;
  updatedBy: string;
  updatedAt: string;
}

/** Invite-code row projection. */
export interface InviteCodeProjection {
  id: string;
  code: string;
  note: string;
  maxUses: number;
  usedCount: number;
  revoked: boolean;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
}

/** Editable policy form fields. */
export interface AccessPolicyInput {
  mode: string;
  allowedEmails: string[];
  allowedUsernames: string[];
  allowedActorPtids: string[];
  selfServiceInvite: boolean;
  deviceApprovalEnabled: boolean;
  deviceApprovalMaxDevices: number;
}

/** Dashboard administrator row for the Security route. */
export interface AdminProjection {
  id: number;
  username: string;
  displayName: string;
  role: string;
  isSuperUser: boolean;
  ptid: string;
  disabled: boolean;
  lastLoginAt: string;
  createdAt: string;
}

/** Create-admin form fields. */
export interface AdminCreateRequest {
  username: string;
  password: string;
  displayName?: string;
}

/** Federation summary row for the Federation route. */
export interface FederationProjection {
  federationId: string;
  name: string;
  description: string;
  status: string;
  sequencerStationPeerId: string;
  memberStationCount: number;
  headSeq: string;
  myRole: string;
  canLeave: boolean;
  canArchive: boolean;
}

/** Member station row for a federation. */
export interface MemberStationProjection {
  stationPeerId: string;
  stationName: string;
  stationUrl: string;
  status: string;
  syncStatus: string;
}

/** AI provider row for the AI route. */
export interface AIProviderProjection {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  builtin: boolean;
  protocol: string;
  runtimeKind: string;
  baseUrl: string;
  credentialStatus: string;
  modelCount: number;
  models: Array<{ id: string; name: string }>;
}

/**
 * Create-provider form fields, mirrored to the Station
 * `agentmodel.CreateProviderRequest` snake_case JSON tags. The gateway binds
 * the body with `encoding/json` directly, so the adapter maps these to
 * `provider_id` / `display_name` / `base_url`.
 */
export interface AIProviderCreateRequest {
  providerId: string;
  displayName: string;
  baseUrl: string;
  protocol?: string;
  cliAdapterId?: string;
}

/**
 * Partial provider update. Only fields present on this object are sent; the
 * proto request uses optional pointers so an omitted field keeps its value.
 */
export interface AIProviderUpdateRequest {
  providerId: string;
  version?: number;
  displayName?: string;
  baseUrl?: string;
  enabled?: boolean;
}

/**
 * Credential entry for `SetCredentialRequest`. The dashboard form uses the
 * simple `api_key` field; richer `credential` / `native_account` variants are
 * owned by the host control plane.
 */
export interface AICredentialSetRequest {
  providerId: string;
  apiKey: string;
}

/** Create-model form fields mirrored to `agentmodel.CreateModelRequest`. */
export interface AIModelCreateRequest {
  providerId: string;
  modelId: string;
  displayName: string;
  contextWindow?: number;
  enabled?: boolean;
}

/** Policy fields mirrored to `agentmodel.SetProviderPolicyRequest`. */
export interface AIProviderPolicyRequest {
  personalProvidersEnabled: boolean;
  revision?: number;
}

/**
 * Access grant set mirrored to `agentmodel.SetProviderAccessRequest`. Grants
 * stay opaque JSON at this boundary because the applet has no grant editor;
 * callers pass the same grant objects the policy API accepts.
 */
export interface AIProviderAccessRequest {
  providerId: string;
  revision?: number;
  grants: unknown[];
}

/** OSS bucket row for the OSS route. */
export interface OSSBucketProjection {
  id: string;
  name: string;
  kind: string;
  visibility: string;
  quotaBytes: number;
  usedBytes: number;
  fileCount: number;
  ttlDays: number;
}

/**
 * Allowed bucket default visibility values, mirrored from the Station OSS
 * service whitelist (`public` / `chat` / `private`). The server defaults an
 * omitted value to `private` and rejects anything else.
 */
export type OSSBucketVisibility = 'public' | 'chat' | 'private';

export const OSS_BUCKET_VISIBILITY_OPTIONS: readonly OSSBucketVisibility[] = [
  'public',
  'chat',
  'private',
];

/** Maximum bucket name length enforced by the Station OSS service. */
export const OSS_BUCKET_NAME_MAX_LENGTH = 120;

/**
 * Create-bucket form fields mirrored to `domain.OSSBucketCreateRequest`
 * snake_case JSON tags. The gateway pins owner to the local station, so no
 * owner field is sent. Zero quota/TTL means unlimited / no TTL.
 */
export interface OSSBucketCreateRequest {
  name: string;
  defaultVisibility?: OSSBucketVisibility;
  quotaBytes?: number;
  ttlDays?: number;
  description?: string;
}

/** OSS usage summary. */
export interface OSSUsageProjection {
  totalBytes: number;
  totalFiles: number;
  bucketCount: number;
}

/** OSS audit event row. */
export interface OSSAuditProjection {
  id: number;
  ts: string;
  action: string;
  fileKey: string;
  bucketId: string;
  actorPTID: string;
  sizeBytes: number;
  outcome: string;
}

/** Flat row for the ReactLynx Sessions route, projected from PeersSessionInfo. */
export interface SessionRowProjection {
  sessionId: string;
  actorPtid: string;
  username: string;
  deviceType: string;
  ipAddress: string;
  lastActiveAt: string;
  createdAt: string;
}

/** Flat row for the ReactLynx Sub-servers route. */
export interface SubServerRowProjection {
  name: string;
  type: string;
  status: string;
}

/** Key/value view for the ReactLynx System route. */
export interface SystemInfoProjection {
  startedAt: string;
  goVersion: string;
  listenAddr: string;
  hostname: string;
  numCPU: number;
  numGoroutine: number;
  memAllocMB: number;
  memSysMB: number;
  gcCount: number;
}

/** Connection-pool projection for the ReactLynx Storage route. */
export interface StoragePoolProjection {
  maxOpen: number;
  open: number;
  inUse: number;
  idle: number;
  waitCount: number;
  waitDurationMS: number;
}

/** Per-table row-count projection for the Storage route. */
export interface StorageTableProjection {
  group: string;
  table: string;
  rows: number;
  error: string;
}

/** Safe view of the `StorageInfo` DTO for the Storage route. */
export interface StorageInfoProjection {
  driver: string;
  pool: StoragePoolProjection | null;
  tables: StorageTableProjection[];
}

export interface NodeAddressProjection {
  type: string;
  address: string;
}

export interface PersistedPeerProjection {
  id: number;
  peerId: string;
  name: string;
  version: string;
  addresses: NodeAddressProjection[];
  createdAt: string;
  updatedAt: string;
}

export interface NodeRegistrationProjection {
  id: string;
  name: string;
  type: string;
  namespaces: string[];
  addresses: string[];
  ttlSeconds: number;
  metadata: Array<{ key: string; value: string }>;
}

export interface NodesOverviewProjection {
  persisted: PersistedPeerProjection[];
  registrations: NodeRegistrationProjection[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/**
 * Normalize a count coming from JSON or a host bridge.
 * Accepts non-negative finite numbers and numeric strings (`"12"`); anything
 * else (missing, `null`, booleans, `"abc"`, negative, `NaN`) becomes `0`.
 */
export function asCount(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) return 0;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  }
  return 0;
}

function nestedRecord(source: Record<string, unknown>, key: string): Record<string, unknown> {
  return asRecord(source[key]) ?? {};
}

function readItemArray(input: unknown): unknown[] {
  if (Array.isArray(input)) return input;
  const envelope = asRecord(input);
  if (envelope && Array.isArray(envelope.items)) return envelope.items;
  return [];
}

/** Project `/dashboard/api/overview/stats` payloads into flat view counts. */
export function projectOverview(input: unknown): OverviewProjection {
  const root = asRecord(input) ?? {};
  const actors = nestedRecord(root, 'actors');
  const nodes = nestedRecord(root, 'nodes');
  const subServers = nestedRecord(root, 'sub_servers');
  const social = nestedRecord(root, 'social');
  const system = nestedRecord(root, 'system');

  return {
    actorsTotal: asCount(actors.total),
    actorsActive: asCount(actors.active),
    actorsNewToday: asCount(actors.new_today),
    actorsNewThisWeek: asCount(actors.new_this_week),
    nodesRegistered: asCount(nodes.registered),
    subServersTotal: asCount(subServers.total),
    subServersRunning: asCount(subServers.running),
    subServersStopped: asCount(subServers.stopped),
    postsTotal: asCount(social.total_posts),
    commentsTotal: asCount(social.total_comments),
    likesTotal: asCount(social.total_likes),
    followsTotal: asCount(social.total_follows),
    postsToday: asCount(social.posts_today),
    startedAt: asString(system.started_at),
    goVersion: asString(system.go_version),
    listenAddr: asString(system.listen_addr),
  };
}

/**
 * Project recent-actor payloads (`ActorSummary[]` or `{ items: [...] }`).
 * Non-object entries are skipped; missing text fields become empty strings.
 */
export function projectActorRows(input: unknown): ActorRowProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => {
      const ptid = asString(entry.ptid);
      const username = asString(entry.preferred_username);
      const name = asString(entry.name);
      return {
        ptid,
        username,
        name,
        displayName: name || username || ptid,
        email: asString(entry.email),
        summary: asString(entry.summary),
        avatarUrl: asString(entry.avatar_url),
        createdAt: asString(entry.created_at),
      };
    });
}

/**
 * Project paginated Actors-route rows from `ActorDetail[]` or an
 * `{ items: [...] }` envelope. Non-object entries are skipped; missing text
 * fields become empty strings and missing/string counters become safe
 * numbers.
 */
export function projectActorDetailRows(input: unknown): ActorDetailProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => {
      const ptid = asString(entry.ptid);
      const username = asString(entry.preferred_username);
      const name = asString(entry.name);
      return {
        ptid,
        username,
        name,
        displayName: name || username || ptid,
        email: asString(entry.email),
        summary: asString(entry.summary),
        avatarUrl: asString(entry.avatar_url),
        status: asString(entry.status),
        createdAt: asString(entry.created_at),
        lastLoginAt: asString(entry.last_login_at),
        postCount: asCount(entry.post_count),
        followerCount: asCount(entry.follower_count),
        followingCount: asCount(entry.following_count),
        sessionCount: asCount(entry.session_count),
      };
    });
}

/**
 * Project the `data` object of `GET /extensibility/dashboard/actors`
 * (`{ total, page, items }`). A missing or malformed page becomes `1` so the
 * pager never divides by zero.
 */
export function projectActorDetailPage(input: unknown): ActorDetailPageProjection {
  const root = asRecord(input) ?? {};
  const page = asCount(root.page);
  return {
    total: asCount(root.total),
    page: page > 0 ? page : 1,
    items: projectActorDetailRows(root.items),
  };
}

function projectMaintenanceCounts(input: unknown): ActorMaintenanceCounts {
  const root = asRecord(input) ?? {};
  return {
    sessions: asCount(root.sessions),
    devices: asCount(root.devices),
    linkOffers: asCount(root.link_offers),
    linkClaims: asCount(root.link_claims),
    recoveryHeads: asCount(root.recovery_heads),
    recoveryRevisions: asCount(root.recovery_revisions),
    identityKeys: asCount(root.identity_keys),
    signingKeys: asCount(root.signing_keys),
  };
}

/**
 * Project the Station `ActorMaintenanceResult` (`data` envelope). The
 * operation is only accepted when it matches a known tier; any other value
 * collapses to `repair-verification` for display safety, while the server is
 * the real validator.
 */
export function projectMaintenanceResult(input: unknown): ActorMaintenanceResult {
  const root = asRecord(input) ?? {};
  const operation =
    root.operation === 'reset-identity-keys' ? 'reset-identity-keys' : 'repair-verification';
  return {
    ptid: asString(root.ptid),
    operation,
    identityReset: root.identity_reset === true || operation === 'reset-identity-keys',
    counts: projectMaintenanceCounts(root.counts),
  };
}

/** Total rows removed, used for the one-line success summary. */
export function maintenanceRemovedTotal(result: ActorMaintenanceResult): number {
  const c = result.counts;
  return (
    c.sessions +
    c.devices +
    c.linkOffers +
    c.linkClaims +
    c.recoveryHeads +
    c.recoveryRevisions +
    c.identityKeys +
    c.signingKeys
  );
}

/**
 * The high-risk reset is only armed when the admin echoes the exact token
 * (case-sensitive, trimmed). This mirrors the server-side check so the button
 * cannot be enabled by a partial/typo input; the server re-validates anyway.
 */
export function isResetConfirmationValid(input: string): boolean {
  return input.trim() === RESET_IDENTITY_CONFIRM_TOKEN;
}

/** Project recent audit-log payloads into compact rows. */
export function projectAuditLogRows(input: unknown): AuditLogRowProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asString(entry.id),
      username: asString(entry.username),
      action: asString(entry.action),
      resource: asString(entry.resource),
      detail: asString(entry.detail),
      ipAddress: asString(entry.ip_address ?? entry.ipAddress),
      userAgent: asString(entry.user_agent ?? entry.userAgent),
      createdAt: asString(entry.created_at),
    }));
}

/** Project a paginated audit-log envelope (`items`/`total`/`page`). */
export function projectAuditLogPage(input: unknown): AuditLogPageProjection {
  const root = asRecord(input) ?? {};
  return {
    items: projectAuditLogRows(root.items ?? input),
    total: asCount(root.total),
    page: asCount(root.page) || 1,
  };
}

/** Project the friend-chat transport stats `data` object. */
export function projectFriendChatStats(input: unknown): FriendChatStatsProjection {
  const root = asRecord(input) ?? {};
  return {
    sessions: asCount(root.sessions),
    messages: asCount(root.messages),
    friendRequests: asCount(root.friend_requests ?? root.friendRequests),
    outbox: asCount(root.outbox),
    attachments: asCount(root.attachments),
    updatedAt: asString(root.updated_at ?? root.updatedAt),
  };
}

/** Project a Relay attachment list envelope (`items`). */
export function projectRelayAttachments(input: unknown): RelayAttachmentProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      relayPeerId: asString(entry.relay_peer_id ?? entry.relayPeerId),
      label: asString(entry.label),
      state: asString(entry.state),
      enabled: entry.enabled === true,
      cleanupPending: entry.cleanup_pending === true,
      controlOrigin: asString(entry.control_origin ?? entry.controlOrigin),
      dialAddresses: asStringArray(entry.dial_addresses ?? entry.dialAddresses),
      lastError: asString(entry.last_error ?? entry.lastError),
      createdAt: asString(entry.created_at ?? entry.createdAt),
      updatedAt: asString(entry.updated_at ?? entry.updatedAt),
    }))
    .filter((row) => row.relayPeerId.length > 0);
}

/** Project a Relay mutation `data` object into a compact result. */
export function projectRelayMutation(input: unknown): RelayMutationResult {
  const root = asRecord(input) ?? {};
  return {
    relayPeerId: asString(root.relay_peer_id ?? root.relayPeerId),
    state: asString(root.state),
  };
}

/** Split a comma/newline/whitespace-separated editor field into a list. */
export function splitListField(value: string): string[] {
  return value
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/** Project the access policy `data` object. */
export function projectAccessPolicy(input: unknown): AccessPolicyProjection {
  const root = asRecord(input) ?? {};
  return {
    mode: asString(root.mode) || 'open',
    allowedEmails: asStringArray(root.allowed_emails ?? root.allowedEmails),
    allowedUsernames: asStringArray(root.allowed_usernames ?? root.allowedUsernames),
    allowedActorPtids: asStringArray(root.allowed_actor_ptids ?? root.allowedActorPtids),
    enabledGates: asStringArray(root.enabled_gates ?? root.enabledGates),
    selfServiceInvite: root.self_service_invite === true,
    deviceApprovalEnabled: root.device_approval_enabled === true,
    deviceApprovalMaxDevices: asCount(root.device_approval_max_devices),
    updatedBy: asString(root.updated_by ?? root.updatedBy),
    updatedAt: asString(root.updated_at ?? root.updatedAt),
  };
}

/** Project an invite-code list envelope (`items`). */
export function projectInviteCodes(input: unknown): InviteCodeProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asString(entry.id),
      code: asString(entry.code),
      note: asString(entry.note),
      maxUses: asCount(entry.max_uses ?? entry.maxUses),
      usedCount: asCount(entry.used_count ?? entry.usedCount),
      revoked: entry.revoked === true,
      createdBy: asString(entry.created_by ?? entry.createdBy),
      createdAt: asString(entry.created_at ?? entry.createdAt),
      expiresAt: asString(entry.expires_at ?? entry.expiresAt),
    }))
    .filter((row) => row.id.length > 0 || row.code.length > 0);
}

/** Project an administrator list envelope (`items`). */
export function projectAdmins(input: unknown): AdminProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asCount(entry.id),
      username: asString(entry.username),
      displayName: asString(entry.display_name ?? entry.displayName),
      role: asString(entry.role) || 'admin',
      isSuperUser: entry.is_super_user === true || entry.isSuperUser === true,
      ptid: asString(entry.ptid),
      disabled: entry.disabled === true,
      lastLoginAt: asString(entry.last_login_at ?? entry.lastLoginAt),
      createdAt: asString(entry.created_at ?? entry.createdAt),
    }))
    .filter((row) => row.username.length > 0);
}

function asText(value: unknown): string {
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  return asString(value);
}

/** Project a federation list envelope (`items`). */
export function projectFederations(input: unknown): FederationProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => {
      const capability = asRecord(entry.capability);
      return {
        federationId: asString(entry.federation_id ?? entry.federationId),
        name: asString(entry.name),
        description: asString(entry.description),
        status: asString(entry.status),
        sequencerStationPeerId: asString(entry.sequencer_station_peer_id ?? entry.sequencerStationPeerId),
        memberStationCount: asCount(entry.member_station_count ?? entry.memberStationCount),
        headSeq: asText(entry.head_seq ?? entry.headSeq),
        myRole: asString(entry.my_role ?? entry.myRole),
        canLeave: capability?.can_leave === true,
        canArchive: capability?.can_archive === true,
      };
    })
    .filter((row) => row.federationId.length > 0);
}

/** Project a member-station list envelope (`items`). */
export function projectMemberStations(input: unknown): MemberStationProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      stationPeerId: asString(entry.station_peer_id ?? entry.stationPeerId),
      stationName: asString(entry.station_name ?? entry.stationName),
      stationUrl: asString(entry.station_url ?? entry.stationUrl),
      status: asString(entry.status),
      syncStatus: asString(entry.sync_status ?? entry.syncStatus),
    }))
    .filter((row) => row.stationPeerId.length > 0);
}

function projectModelRefs(input: unknown): Array<{ id: string; name: string }> {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => {
      if (typeof entry === 'string') return { id: entry, name: entry };
      const record = asRecord(entry);
      if (!record) return null;
      const id = asString(record.id ?? record.model_id ?? record.modelId);
      const name = asString(record.name ?? record.display_name ?? id);
      return id ? { id, name: name || id } : null;
    })
    .filter((entry): entry is { id: string; name: string } => entry !== null);
}

/** Project an AI provider list envelope (`items`). */
export function projectAIProviders(input: unknown): AIProviderProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => {
      const models = projectModelRefs(entry.models);
      const credential = asRecord(entry.credential_status ?? entry.credentialStatus);
      return {
        id: asString(entry.id),
        name: asString(entry.name) || asString(entry.id),
        description: asString(entry.description),
        enabled: entry.enabled === true,
        builtin: entry.builtin === true,
        protocol: asString(entry.protocol),
        runtimeKind: asString(entry.runtime_kind ?? entry.runtimeKind),
        baseUrl: asString(entry.base_url ?? entry.baseUrl),
        credentialStatus: asString(credential?.status ?? entry.credential_status ?? entry.credentialStatus) || 'unknown',
        modelCount: models.length || asCount(entry.model_count ?? entry.modelCount),
        models,
      };
    })
    .filter((row) => row.id.length > 0);
}

/**
 * Parse the create-model context-window editor field. Blank means "unset"
 * (zero is omitted from the request); non-numeric, negative or fractional
 * input collapses to `0` so the UI never sends `NaN` or a negative int32.
 */
export function parseContextWindow(value: string): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

/**
 * Validate the create-bucket name against the Station OSS service rules:
 * non-empty after trimming and at most {@link OSS_BUCKET_NAME_MAX_LENGTH}
 * characters. Returns an actionable error message, or an empty string when
 * the name is valid. The server re-validates.
 */
export function validateOSSBucketName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'Bucket name is required.';
  if (trimmed.length > OSS_BUCKET_NAME_MAX_LENGTH) {
    return `Bucket name must be ${OSS_BUCKET_NAME_MAX_LENGTH} characters or fewer.`;
  }
  return '';
}

/**
 * Parse the quota-bytes editor field. Blank means unlimited (`0`);
 * non-numeric, negative or fractional input collapses to a safe non-negative
 * whole number so the UI never sends `NaN` or a negative int64.
 */
export function parseQuotaBytes(value: string): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

/**
 * Parse the TTL-days editor field. Blank means no TTL (`0`); invalid input
 * collapses to `0` with the same fail-safe contract as {@link parseQuotaBytes}.
 */
export function parseTTLDays(value: string): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

/**
 * Check whether a non-blank numeric editor field holds a whole non-negative
 * number. The fail-safe parsers collapse malformed input to `0`, which is also
 * a legitimate explicit value, so form validation uses this stricter check.
 */
export function isNonNegativeWholeNumber(value: string): boolean {
  return /^\d+$/.test(value.trim());
}

/** Project an OSS bucket list envelope (`items`). */
export function projectOSSBuckets(input: unknown): OSSBucketProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asString(entry.id),
      name: asString(entry.name),
      kind: asString(entry.kind),
      visibility: asString(entry.default_visibility ?? entry.visibility),
      quotaBytes: asCount(entry.quota_bytes),
      usedBytes: asCount(entry.used_bytes),
      fileCount: asCount(entry.file_count),
      ttlDays: asCount(entry.ttl_days),
    }))
    .filter((row) => row.id.length > 0 || row.name.length > 0);
}

/** Project the OSS usage `data` object. */
export function projectOSSUsage(input: unknown): OSSUsageProjection {
  const root = asRecord(input) ?? {};
  return {
    totalBytes: asCount(root.total_bytes),
    totalFiles: asCount(root.total_files),
    bucketCount: asCount(root.bucket_count),
  };
}

/** Project an OSS audit list envelope (`items`). */
export function projectOSSAudit(input: unknown): OSSAuditProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asCount(entry.id),
      ts: asString(entry.ts ?? entry.created_at),
      action: asString(entry.action),
      fileKey: asString(entry.file_key),
      bucketId: asString(entry.bucket_id),
      actorPTID: asString(entry.actor_ptid),
      sizeBytes: asCount(entry.size_bytes),
      outcome: asString(entry.outcome),
    }))
    .filter((row) => row.action.length > 0 || row.fileKey.length > 0);
}

/** Project global active-session payloads into compact Lynx rows. */
export function projectSessionRows(input: unknown): SessionRowProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      sessionId: asString(entry.session_id),
      actorPtid: asString(entry.actor_ptid),
      username: asString(entry.preferred_username),
      deviceType: asString(entry.device_type),
      ipAddress: asString(entry.ip_address),
      lastActiveAt: asString(entry.last_active_at),
      createdAt: asString(entry.created_at),
    }));
}

/** Project subserver payloads into compact Lynx rows. */
export function projectSubserverRows(input: unknown): SubServerRowProjection[] {
  return readItemArray(input)
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      name: asString(entry.name),
      type: asString(entry.type),
      status: asString(entry.status),
    }));
}

/** Project the SystemInfo `data` object into a safe key/value view. */
export function projectSystemInfo(input: unknown): SystemInfoProjection {
  const root = asRecord(input) ?? {};
  return {
    startedAt: asString(root.started_at),
    goVersion: asString(root.go_version),
    listenAddr: asString(root.listen_addr),
    hostname: asString(root.hostname),
    numCPU: asCount(root.num_cpu),
    numGoroutine: asCount(root.num_goroutine),
    memAllocMB: asCount(root.mem_alloc_mb),
    memSysMB: asCount(root.mem_sys_mb),
    gcCount: asCount(root.gc_count),
  };
}

function projectStoragePool(input: unknown): StoragePoolProjection | null {
  const pool = asRecord(input);
  if (!pool) return null;
  return {
    maxOpen: asCount(pool.max_open_connections),
    open: asCount(pool.open_connections),
    inUse: asCount(pool.in_use),
    idle: asCount(pool.idle),
    waitCount: asCount(pool.wait_count),
    waitDurationMS: asCount(pool.wait_duration_ms),
  };
}

function projectStorageTables(input: unknown): StorageTableProjection[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      group: asString(entry.group),
      table: asString(entry.table),
      rows: asCount(entry.rows),
      error: asString(entry.error),
    }))
    .filter((row) => row.table.length > 0 || row.group.length > 0);
}

/** Project the StorageInfo `data` object into a safe view. */
export function projectStorageInfo(input: unknown): StorageInfoProjection {
  const root = asRecord(input) ?? {};
  return {
    driver: asString(root.driver),
    pool: projectStoragePool(root.pool),
    tables: projectStorageTables(root.tables),
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => asString(item)).filter((item) => item.length > 0);
}

function projectNodeAddresses(input: unknown): NodeAddressProjection[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      type: asString(entry.type),
      address: asString(entry.addr ?? entry.address),
    }))
    .filter((entry) => entry.address.length > 0);
}

function projectPersistedPeers(input: unknown): PersistedPeerProjection[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asCount(entry.id),
      peerId: asString(entry.peer_id ?? entry.peerId),
      name: asString(entry.name),
      version: asString(entry.version),
      addresses: projectNodeAddresses(entry.addresses),
      createdAt: asString(entry.created_at ?? entry.createdAt),
      updatedAt: asString(entry.updated_at ?? entry.updatedAt),
    }))
    .filter((peer) => peer.peerId.length > 0 || peer.name.length > 0 || peer.id > 0);
}

function projectNodeMetadata(input: unknown): Array<{ key: string; value: string }> {
  const metadata = asRecord(input);
  if (!metadata) return [];
  return Object.entries(metadata)
    .map(([key, value]) => ({ key, value: asString(value) }))
    .filter((entry) => entry.value.length > 0);
}

function projectNodeRegistrations(input: unknown): NodeRegistrationProjection[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => asRecord(entry))
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .map((entry) => ({
      id: asString(entry.id),
      name: asString(entry.name),
      type: asString(entry.type),
      namespaces: asStringArray(entry.namespaces),
      addresses: asStringArray(entry.addresses),
      ttlSeconds: asCount(entry.ttl_seconds ?? entry.ttlSeconds),
      metadata: projectNodeMetadata(entry.metadata),
    }))
    .filter((registration) => registration.id.length > 0 || registration.name.length > 0);
}

/** Project the Station `NodesOverview` DTO into safe Lynx view rows. */
export function projectNodesOverview(input: unknown): NodesOverviewProjection {
  const root = asRecord(input) ?? {};
  return {
    persisted: projectPersistedPeers(root.persisted),
    registrations: projectNodeRegistrations(root.registrations),
  };
}

/**
 * Error used when no Station/host bridge is available for the dashboard-api
 * surface. The shipped applet manifest only allowlists the D15 extensibility
 * gateway, so the entry injects this until a dashboard-api capability exists.
 */
export class DashboardDataUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DashboardDataUnavailableError';
  }
}

export const DASHBOARD_API_UNBRIDGED_MESSAGE =
  'Dashboard REST data is not exposed by this applet host bridge yet; the Station dashboard-api allowlist is required.';

/**
 * Placeholder backend for the current plugin manifest. Every read rejects
 * with an actionable error so the UI shows its error/retry state instead of
 * fabricating overview data. Replace with a transport-backed adapter once the
 * host exposes `/dashboard/api/overview/*` to `peers.dashboard`.
 */
export const unavailableDashboardBackend: DashboardBackend = {
  getOverviewStats: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getRecentActors: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getRecentAuditLogs: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listActors: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getNodesOverview: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getActiveSessions: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getSubservers: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getSystemInfo: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getStorageInfo: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getAuditLogs: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getFriendChatStats: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listRelayAttachments: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  importRelayAttachment: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteRelayAttachment: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  retryRelayAttachment: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getAccessPolicy: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  updateAccessPolicy: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listInviteCodes: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createInviteCode: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  revokeInviteCode: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listAdmins: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createAdmin: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  setAdminEnabled: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteAdmin: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listFederations: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listFederationStations: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createFederation: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  joinFederation: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  leaveFederation: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteFederation: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listAIProviders: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createAIProvider: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  updateAIProvider: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteAIProvider: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  setAICredential: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteAICredential: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createAIModel: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  setAIProviderPolicy: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  setAIProviderAccess: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listOSSBuckets: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  createOSSBucket: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  deleteOSSBucket: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  getOSSUsage: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  listOSSAudit: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
  repairActor: () =>
    Promise.reject(new DashboardDataUnavailableError(DASHBOARD_API_UNBRIDGED_MESSAGE)),
};

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message;
  return 'Unknown dashboard data error';
}
