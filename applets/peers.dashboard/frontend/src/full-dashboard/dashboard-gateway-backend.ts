import {
  GATEWAY_SERVICE,
  GatewayError,
  type GatewayTransport,
} from '../dashboard-gateway.ts';
import {
  projectMaintenanceResult,
  projectRelayMutation,
  type ActorMaintenanceResult,
  type ActorRepairRequest,
  type ActorListQuery,
  type AIProviderAccessRequest,
  type AIProviderCreateRequest,
  type AIProviderPolicyRequest,
  type AIProviderUpdateRequest,
  type AICredentialSetRequest,
  type AIModelCreateRequest,
  type DashboardBackend,
  type OSSBucketCreateRequest,
} from './dashboard-data.ts';

export const PATH_DASHBOARD_OVERVIEW_STATS =
  '/api/v1/extensibility/dashboard/overview/stats';
export const PATH_DASHBOARD_RECENT_ACTORS =
  '/api/v1/extensibility/dashboard/overview/recent-actors';
export const PATH_DASHBOARD_RECENT_AUDIT_LOGS =
  '/api/v1/extensibility/dashboard/overview/recent-audit-logs';
export const PATH_DASHBOARD_ACTORS = '/api/v1/extensibility/dashboard/actors';
export const PATH_DASHBOARD_NODES = '/api/v1/extensibility/dashboard/nodes';
export const PATH_DASHBOARD_ACTIVE_SESSIONS =
  '/api/v1/extensibility/dashboard/sessions/active';
export const PATH_DASHBOARD_SUBSERVERS =
  '/api/v1/extensibility/dashboard/system/subservers';
export const PATH_DASHBOARD_SYSTEM_INFO =
  '/api/v1/extensibility/dashboard/system/info';
export const PATH_DASHBOARD_STORAGE_INFO =
  '/api/v1/extensibility/dashboard/storage/info';
export const PATH_DASHBOARD_AUDIT_LOGS =
  '/api/v1/extensibility/dashboard/audit-logs';
export const PATH_DASHBOARD_TRANSPORT_STATS =
  '/api/v1/extensibility/dashboard/transport/friend-chat-stats';
export const PATH_DASHBOARD_RELAY_ATTACHMENTS =
  '/api/v1/extensibility/dashboard/relay/attachments';
export const PATH_DASHBOARD_RELAY_IMPORT =
  '/api/v1/extensibility/dashboard/relay/attachments/import';
export const PATH_DASHBOARD_RELAY_DELETE =
  '/api/v1/extensibility/dashboard/relay/attachments/delete';
export const PATH_DASHBOARD_RELAY_RETRY =
  '/api/v1/extensibility/dashboard/relay/attachments/retry';
export const PATH_DASHBOARD_ACCESS_POLICY =
  '/api/v1/extensibility/dashboard/access-gates/policy';
export const PATH_DASHBOARD_INVITE_CODES =
  '/api/v1/extensibility/dashboard/access-gates/invite-codes';
export const PATH_DASHBOARD_INVITE_CODE_CREATE =
  '/api/v1/extensibility/dashboard/access-gates/invite-codes/create';
export const PATH_DASHBOARD_INVITE_CODE_REVOKE =
  '/api/v1/extensibility/dashboard/access-gates/invite-codes/revoke';
export const PATH_DASHBOARD_ADMINS =
  '/api/v1/extensibility/dashboard/security/admins';
export const PATH_DASHBOARD_ADMIN_CREATE =
  '/api/v1/extensibility/dashboard/security/admins/create';
export const PATH_DASHBOARD_ADMIN_ENABLE =
  '/api/v1/extensibility/dashboard/security/admins/enable';
export const PATH_DASHBOARD_ADMIN_DISABLE =
  '/api/v1/extensibility/dashboard/security/admins/disable';
export const PATH_DASHBOARD_ADMIN_DELETE =
  '/api/v1/extensibility/dashboard/security/admins/delete';
export const PATH_DASHBOARD_FEDERATION_LIST =
  '/api/v1/extensibility/dashboard/federation/list';
export const PATH_DASHBOARD_FEDERATION_STATIONS =
  '/api/v1/extensibility/dashboard/federation/stations';
export const PATH_DASHBOARD_FEDERATION_CREATE =
  '/api/v1/extensibility/dashboard/federation/create';
export const PATH_DASHBOARD_FEDERATION_JOIN =
  '/api/v1/extensibility/dashboard/federation/join';
export const PATH_DASHBOARD_FEDERATION_LEAVE =
  '/api/v1/extensibility/dashboard/federation/leave';
export const PATH_DASHBOARD_FEDERATION_DELETE =
  '/api/v1/extensibility/dashboard/federation/delete';
export const PATH_DASHBOARD_AI_PROVIDERS =
  '/api/v1/extensibility/dashboard/ai/providers';
export const PATH_DASHBOARD_AI_PROVIDER_CREATE =
  '/api/v1/extensibility/dashboard/ai/providers/create';
export const PATH_DASHBOARD_AI_PROVIDER_UPDATE =
  '/api/v1/extensibility/dashboard/ai/providers/update';
export const PATH_DASHBOARD_AI_PROVIDER_DELETE =
  '/api/v1/extensibility/dashboard/ai/providers/delete';
export const PATH_DASHBOARD_AI_CREDENTIAL_SET =
  '/api/v1/extensibility/dashboard/ai/credentials/set';
export const PATH_DASHBOARD_AI_CREDENTIAL_DELETE =
  '/api/v1/extensibility/dashboard/ai/credentials/delete';
export const PATH_DASHBOARD_AI_MODEL_CREATE =
  '/api/v1/extensibility/dashboard/ai/models/create';
export const PATH_DASHBOARD_AI_POLICY_SET =
  '/api/v1/extensibility/dashboard/ai/policy/set';
export const PATH_DASHBOARD_AI_ACCESS_SET =
  '/api/v1/extensibility/dashboard/ai/access/set';
export const PATH_DASHBOARD_OSS_BUCKETS =
  '/api/v1/extensibility/dashboard/oss/buckets';
export const PATH_DASHBOARD_OSS_BUCKET_CREATE =
  '/api/v1/extensibility/dashboard/oss/buckets/create';
export const PATH_DASHBOARD_OSS_BUCKET_DELETE =
  '/api/v1/extensibility/dashboard/oss/buckets/delete';
export const PATH_DASHBOARD_OSS_USAGE =
  '/api/v1/extensibility/dashboard/oss/usage';
export const PATH_DASHBOARD_OSS_AUDIT =
  '/api/v1/extensibility/dashboard/oss/audit';
export const PATH_DASHBOARD_ACTOR_REPAIR =
  '/api/v1/extensibility/dashboard/actors/repair';

interface DashboardEnvelope {
  allowed?: boolean;
  data?: unknown;
  items?: unknown;
  total?: number;
  page?: number;
  id?: string;
  code?: string;
  reason?: string;
  confirm?: string;
}

async function readEnvelope(response: {
  status: number;
  body: unknown;
}): Promise<DashboardEnvelope> {
  let body: unknown = response.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      throw new GatewayError('bad_response', response.status, 'Dashboard gateway returned non-JSON response');
    }
  }
  return (body ?? {}) as DashboardEnvelope;
}

async function getDashboardEnvelope(
  transport: GatewayTransport,
  path: string,
): Promise<DashboardEnvelope> {
  const response = await transport.request({
    service: GATEWAY_SERVICE,
    path,
    method: 'GET',
  });
  const envelope = await readEnvelope(response);
  if (response.status < 200 || response.status >= 300 || envelope.allowed === false) {
    const kind = response.status === 401 || response.status === 403 ? 'denied' : 'unavailable';
    throw new GatewayError(
      kind,
      response.status,
      envelope.reason ?? `Dashboard gateway request failed with status ${response.status}`,
      envelope.code,
    );
  }
  return envelope;
}

async function postDashboardCommand(
  transport: GatewayTransport,
  path: string,
  payload: unknown,
): Promise<DashboardEnvelope> {
  const response = await transport.request({
    service: GATEWAY_SERVICE,
    path,
    method: 'POST',
    body: payload,
  });
  const envelope = await readEnvelope(response);
  if (response.status < 200 || response.status >= 300 || envelope.allowed === false) {
    const kind = response.status === 401 || response.status === 403 ? 'denied' : 'unavailable';
    throw new GatewayError(
      kind,
      response.status,
      envelope.reason ?? `Dashboard gateway command failed with status ${response.status}`,
      envelope.code,
    );
  }
  return envelope;
}

function withLimit(path: string, limit: number): string {
  return `${path}?limit=${Math.max(1, Math.min(100, Math.floor(limit) || 10))}`;
}

/**
 * Build the Actors list query. Page is 1-based and defaults to 1; a
 * non-positive page_size falls back to the Station default of 20 and the
 * upper bound is clamped to 100. Search is trimmed and percent-encoded so
 * spaces and `&` cannot inject extra query parameters.
 */
export function buildActorsPath(query: ActorListQuery): string {
  const parsedPage = Math.floor(Number(query.page));
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const parsedPageSize = Math.floor(Number(query.pageSize));
  const pageSize =
    Number.isFinite(parsedPageSize) && parsedPageSize > 0
      ? Math.min(100, parsedPageSize)
      : 20;
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const params = [`page=${page}`, `page_size=${pageSize}`];
  if (search.length > 0) params.push(`search=${encodeURIComponent(search)}`);
  return `${PATH_DASHBOARD_ACTORS}?${params.join('&')}`;
}

/**
 * Bind the ReactLynx dashboard data contract to the official D15 plugin
 * gateway. The Host bridge injects the delegated token and enforces the
 * manifest path/capability allowlist; this adapter never stores credentials.
 */
export function createGatewayDashboardBackend(transport: GatewayTransport): DashboardBackend {
  return {
    async getOverviewStats() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_OVERVIEW_STATS);
      return envelope.data ?? {};
    },
    async getRecentActors(limit = 10) {
      const envelope = await getDashboardEnvelope(
        transport,
        withLimit(PATH_DASHBOARD_RECENT_ACTORS, limit),
      );
      return envelope.items ?? [];
    },
    async getRecentAuditLogs(limit = 10) {
      const envelope = await getDashboardEnvelope(
        transport,
        withLimit(PATH_DASHBOARD_RECENT_AUDIT_LOGS, limit),
      );
      return envelope.items ?? [];
    },
    async listActors(query) {
      const envelope = await getDashboardEnvelope(transport, buildActorsPath(query));
      return envelope.data ?? {};
    },
    async getNodesOverview() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_NODES);
      return envelope.data ?? {};
    },
    async getActiveSessions(limit = 50) {
      const safeLimit = Math.max(1, Math.min(200, Math.floor(limit) || 50));
      const envelope = await getDashboardEnvelope(
        transport,
        `${PATH_DASHBOARD_ACTIVE_SESSIONS}?limit=${safeLimit}`,
      );
      return envelope.items ?? [];
    },
    async getSubservers() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_SUBSERVERS);
      return envelope.items ?? [];
    },
    async getSystemInfo() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_SYSTEM_INFO);
      return envelope.data ?? {};
    },
    async getStorageInfo() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_STORAGE_INFO);
      return envelope.data ?? {};
    },
    async getAuditLogs(page = 1, pageSize = 30) {
      const safePage = Math.max(1, Math.floor(page) || 1);
      const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize) || 30));
      return getDashboardEnvelope(
        transport,
        `${PATH_DASHBOARD_AUDIT_LOGS}?page=${safePage}&page_size=${safeSize}`,
      );
    },
    async getFriendChatStats() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_TRANSPORT_STATS);
      return envelope.data ?? {};
    },
    async listRelayAttachments() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_RELAY_ATTACHMENTS);
      return envelope.items ?? [];
    },
    async importRelayAttachment(invitation: unknown) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_RELAY_IMPORT, invitation);
      return projectRelayMutation(envelope.data);
    },
    async deleteRelayAttachment(relayPeerId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_RELAY_DELETE, {
        relay_peer_id: relayPeerId,
      });
      return projectRelayMutation(envelope.data);
    },
    async retryRelayAttachment(relayPeerId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_RELAY_RETRY, {
        relay_peer_id: relayPeerId,
      });
      return projectRelayMutation(envelope.data);
    },
    async getAccessPolicy() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_ACCESS_POLICY);
      return envelope.data ?? {};
    },
    async updateAccessPolicy(input) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_ACCESS_POLICY, {
        mode: input.mode,
        allowed_emails: input.allowedEmails,
        allowed_usernames: input.allowedUsernames,
        allowed_actor_ptids: input.allowedActorPtids,
        self_service_invite: input.selfServiceInvite,
        device_approval_enabled: input.deviceApprovalEnabled,
        device_approval_max_devices: input.deviceApprovalMaxDevices,
      });
      return envelope.data ?? {};
    },
    async listInviteCodes(includeRevoked = false) {
      const suffix = includeRevoked ? '?include_revoked=1' : '';
      const envelope = await getDashboardEnvelope(
        transport,
        `${PATH_DASHBOARD_INVITE_CODES}${suffix}`,
      );
      return envelope.items ?? [];
    },
    async createInviteCode(request) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_INVITE_CODE_CREATE, {
        ...(request.code ? { code: request.code } : {}),
        ...(request.note ? { note: request.note } : {}),
        ...(request.maxUses !== undefined ? { max_uses: request.maxUses } : {}),
        ...(request.expiresAt ? { expires_at: request.expiresAt } : {}),
      });
      return envelope.data ?? {};
    },
    async revokeInviteCode(id: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_INVITE_CODE_REVOKE, { id });
      return envelope.data ?? {};
    },
    async listAdmins() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_ADMINS);
      return envelope.items ?? [];
    },
    async createAdmin(request) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_ADMIN_CREATE, {
        username: request.username,
        password: request.password,
        ...(request.displayName ? { display_name: request.displayName } : {}),
      });
      return envelope.data ?? {};
    },
    async setAdminEnabled(id: number, enabled: boolean) {
      const path = enabled ? PATH_DASHBOARD_ADMIN_ENABLE : PATH_DASHBOARD_ADMIN_DISABLE;
      const envelope = await postDashboardCommand(transport, path, { id });
      return envelope.data ?? {};
    },
    async deleteAdmin(id: number) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_ADMIN_DELETE, { id });
      return envelope.data ?? {};
    },
    async listFederations() {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_LIST, {});
      return envelope.items ?? [];
    },
    async listFederationStations(federationId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_STATIONS, {
        federation_id: federationId,
      });
      return envelope.items ?? [];
    },
    async createFederation(name: string, description: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_CREATE, {
        name,
        description,
        policy_type: 'single_admin',
      });
      return envelope.data ?? {};
    },
    async joinFederation(federationId: string, endpoint: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_JOIN, {
        federation_id: federationId,
        federation_endpoint: endpoint,
      });
      return envelope.data ?? {};
    },
    async leaveFederation(federationId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_LEAVE, {
        federation_id: federationId,
      });
      return envelope.data ?? {};
    },
    async deleteFederation(federationId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_FEDERATION_DELETE, {
        federation_id: federationId,
      });
      return envelope.data ?? {};
    },
    async listAIProviders() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_AI_PROVIDERS);
      return envelope.items ?? [];
    },
    async createAIProvider(request: AIProviderCreateRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_PROVIDER_CREATE, {
        provider_id: request.providerId,
        display_name: request.displayName,
        base_url: request.baseUrl,
        ...(request.protocol ? { protocol: request.protocol } : {}),
        ...(request.cliAdapterId ? { cli_adapter_id: request.cliAdapterId } : {}),
      });
      return envelope.data ?? {};
    },
    async updateAIProvider(request: AIProviderUpdateRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_PROVIDER_UPDATE, {
        provider_id: request.providerId,
        ...(request.version !== undefined ? { version: request.version } : {}),
        ...(request.displayName !== undefined ? { display_name: request.displayName } : {}),
        ...(request.baseUrl !== undefined ? { base_url: request.baseUrl } : {}),
        ...(request.enabled !== undefined ? { enabled: request.enabled } : {}),
      });
      return envelope.data ?? {};
    },
    async deleteAIProvider(providerId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_PROVIDER_DELETE, {
        provider_id: providerId,
      });
      return envelope.data ?? {};
    },
    async setAICredential(request: AICredentialSetRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_CREDENTIAL_SET, {
        provider_id: request.providerId,
        api_key: request.apiKey,
      });
      return envelope.data ?? {};
    },
    async deleteAICredential(providerId: string) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_CREDENTIAL_DELETE, {
        provider_id: providerId,
      });
      return envelope.data ?? {};
    },
    async createAIModel(request: AIModelCreateRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_MODEL_CREATE, {
        provider_id: request.providerId,
        model_id: request.modelId,
        display_name: request.displayName,
        ...(request.contextWindow !== undefined && request.contextWindow > 0
          ? { context_window: request.contextWindow }
          : {}),
        ...(request.enabled !== undefined ? { enabled: request.enabled } : {}),
      });
      return envelope.data ?? {};
    },
    async setAIProviderPolicy(request: AIProviderPolicyRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_POLICY_SET, {
        personal_providers_enabled: request.personalProvidersEnabled,
        ...(request.revision !== undefined ? { revision: request.revision } : {}),
      });
      return envelope.data ?? {};
    },
    async setAIProviderAccess(request: AIProviderAccessRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_AI_ACCESS_SET, {
        provider_id: request.providerId,
        grants: request.grants,
        ...(request.revision !== undefined ? { revision: request.revision } : {}),
      });
      return envelope.data ?? {};
    },
    async listOSSBuckets() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_OSS_BUCKETS);
      return envelope.items ?? [];
    },
    async createOSSBucket(request: OSSBucketCreateRequest) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_OSS_BUCKET_CREATE, {
        name: request.name,
        default_visibility: request.defaultVisibility ?? 'private',
        ...(request.quotaBytes !== undefined && request.quotaBytes > 0
          ? { quota_bytes: request.quotaBytes }
          : {}),
        ...(request.ttlDays !== undefined && request.ttlDays > 0 ? { ttl_days: request.ttlDays } : {}),
        ...(request.description && request.description.trim().length > 0
          ? { description: request.description }
          : {}),
      });
      return envelope.data ?? {};
    },
    async deleteOSSBucket(id: string, force = false) {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_OSS_BUCKET_DELETE, {
        id,
        ...(force ? { force: true } : {}),
      });
      return { id: typeof envelope.id === 'string' && envelope.id.length > 0 ? envelope.id : id };
    },
    async getOSSUsage() {
      const envelope = await getDashboardEnvelope(transport, PATH_DASHBOARD_OSS_USAGE);
      return envelope.data ?? {};
    },
    async listOSSAudit(page = 1, pageSize = 20) {
      const envelope = await getDashboardEnvelope(
        transport,
        `${PATH_DASHBOARD_OSS_AUDIT}?page=${page}&page_size=${pageSize}`,
      );
      return envelope.items ?? [];
    },
    async repairActor(request: ActorRepairRequest): Promise<ActorMaintenanceResult> {
      const envelope = await postDashboardCommand(transport, PATH_DASHBOARD_ACTOR_REPAIR, {
        ptid: request.ptid,
        operation: request.operation,
        ...(request.confirm ? { confirm: request.confirm } : {}),
      });
      return projectMaintenanceResult(envelope.data);
    },
  };
}
