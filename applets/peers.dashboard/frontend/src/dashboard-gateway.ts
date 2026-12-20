/**
 * peers.dashboard — D15 Station admin gateway client.
 *
 * This module is framework-agnostic and has no runtime dependency on the Lynx
 * SDK: the React layer adapts `sdk.network` to the structural
 * {@link GatewayTransport}, while tests inject a loopback/fetch transport.
 *
 * The DTOs mirror the real Station extensibility gateway contract:
 * - `extensibility/gateway/catalog.go` (`CatalogPolicy`, `InstallState`,
 *   numeric `TrustTier` 0..=3)
 * - `extensibility/gateway/hertzadapter/admin.go`
 *   (overview/plugins/revocations)
 * - `extensibility/gateway/hertzadapter/plugins_admin.go`
 *   (install/uninstall)
 *
 * The applet never makes trust/role decisions locally. It renders the
 * gateway's verdict: a successful admin-scope read is itself the
 * server-verified owner/admin signal; 401/403 is a denied view.
 */

import {
  projectDashboard,
  type DashboardViewModel,
  type OverviewSnapshot,
  type PluginRow,
} from './dashboard-model.ts';

/** Service id declared in applet.manifest.json `services[].id`. */
export const GATEWAY_SERVICE = 'plugin-gateway';

export const PATH_OVERVIEW = '/api/v1/extensibility/overview';
export const PATH_PLUGINS = '/api/v1/extensibility/plugins';
export const PATH_INSTALL = '/api/v1/extensibility/plugins/install';
export const PATH_REVOCATIONS = '/api/v1/extensibility/revocations';
export const PATH_UNINSTALL = '/api/v1/extensibility/plugins/uninstall';

export const TRUST_LABELS = [
  'L0-official',
  'L1-verified',
  'L2-community',
  'L3-untrusted',
] as const;

export type TrustLabel = (typeof TRUST_LABELS)[number];

/**
 * Map the gateway numeric trust tier (Go `TrustTier` int, L0=0 official).
 * Any missing/non-integer/out-of-range value fails closed to L3-untrusted;
 * an unknown tier must never render as official.
 */
export function trustLabelFromTier(trust: unknown): TrustLabel {
  if (
    typeof trust === 'number' &&
    Number.isInteger(trust) &&
    trust >= 0 &&
    trust <= TRUST_LABELS.length - 1
  ) {
    return TRUST_LABELS[trust];
  }
  return 'L3-untrusted';
}

interface GatewayInstallStateDTO {
  installationId?: string;
  exists?: boolean;
  enabled?: boolean;
  consent?: boolean;
}

export interface GatewayPolicyDTO {
  pluginId: string;
  pluginVersion: string;
  installationId?: string;
  trust?: number;
  capabilities?: string[];
  install?: GatewayInstallStateDTO;
}

interface OverviewDTO {
  pluginCount?: number;
  enabledCount?: number;
  pendingConsentCount?: number;
  revokedTokenCount?: number;
}

interface OverviewEnvelope {
  allowed?: boolean;
  overview?: OverviewDTO;
  code?: string;
  reason?: string;
}

interface PluginsEnvelope {
  allowed?: boolean;
  plugins?: GatewayPolicyDTO[];
  code?: string;
  reason?: string;
}

interface ActionEnvelope {
  allowed?: boolean;
  code?: string;
  reason?: string;
  revoked?: Record<string, boolean>;
  installed?: { pluginId?: string; pluginVersion?: string; installationId?: string };
  uninstalled?: { pluginId?: string; installationId?: string; removed?: number };
}

/** Structural subset of the applet-sdk `NetworkAPI.request` result. */
export interface GatewayRequestOptions {
  service: string;
  path: string;
  method?: 'GET' | 'POST';
  body?: unknown;
}

export interface GatewayTransport {
  request(options: GatewayRequestOptions): Promise<{
    status: number;
    body: unknown;
  }>;
}

export type GatewayFailureKind = 'denied' | 'unavailable' | 'bad_response';

export class GatewayError extends Error {
  readonly kind: GatewayFailureKind;
  readonly status: number;
  readonly code?: string;

  constructor(kind: GatewayFailureKind, status: number, message: string, code?: string) {
    super(message);
    this.name = 'GatewayError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

/** The host bridge may return a parsed object or a raw JSON string. */
function asJsonObject(body: unknown): Record<string, unknown> {
  if (body && typeof body === 'object') return body as Record<string, unknown>;
  if (typeof body === 'string' && body.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(body);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      // Fall through to a typed bad-response failure.
    }
  }
  throw new GatewayError('bad_response', 200, 'gateway returned a non-JSON response');
}

function failureFromResponse(status: number, envelope: Record<string, unknown>): GatewayError {
  const code = typeof envelope.code === 'string' ? envelope.code : undefined;
  const reason = typeof envelope.reason === 'string' ? envelope.reason : undefined;
  const kind: GatewayFailureKind = status === 401 || status === 403 ? 'denied' : 'unavailable';
  return new GatewayError(
    kind,
    status,
    reason ?? `gateway request failed with status ${status}`,
    code,
  );
}

async function getJson<T>(
  transport: GatewayTransport,
  path: string,
): Promise<{ status: number; envelope: T }> {
  const response = await transport.request({ service: GATEWAY_SERVICE, path, method: 'GET' });
  const envelope = asJsonObject(response.body) as T & Record<string, unknown>;
  if (response.status < 200 || response.status >= 300 || envelope.allowed === false) {
    throw failureFromResponse(response.status, envelope);
  }
  return { status: response.status, envelope };
}

async function postJson<T>(
  transport: GatewayTransport,
  path: string,
  body: unknown,
): Promise<T> {
  const response = await transport.request({
    service: GATEWAY_SERVICE,
    path,
    method: 'POST',
    body,
  });
  const envelope = asJsonObject(response.body) as T & Record<string, unknown>;
  if (response.status < 200 || response.status >= 300 || envelope.allowed === false) {
    throw failureFromResponse(response.status, envelope);
  }
  return envelope;
}

function toFiniteCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function mapOverview(dto: OverviewDTO | undefined): OverviewSnapshot {
  return {
    stationId: '',
    pluginCount: toFiniteCount(dto?.pluginCount),
    enabledCount: toFiniteCount(dto?.enabledCount),
    pendingConsentCount: toFiniteCount(dto?.pendingConsentCount),
    revokedTokenCount: toFiniteCount(dto?.revokedTokenCount),
  };
}

/**
 * Project one Station `CatalogPolicy` into a dashboard row. Identity fields are
 * required by the contract; a malformed record is skipped by the caller rather
 * than rendering a phantom plugin.
 */
export function mapPolicyToRow(dto: GatewayPolicyDTO): PluginRow | null {
  if (!dto || typeof dto.pluginId !== 'string' || dto.pluginId.length === 0) {
    return null;
  }
  const install = dto.install;
  const enabled = install?.enabled === true;
  const exists = install?.exists === true;
  const state: PluginRow['state'] = enabled ? 'enabled' : exists ? 'installed' : 'disabled';
  return {
    id: dto.pluginId,
    name: dto.pluginId,
    version: typeof dto.pluginVersion === 'string' ? dto.pluginVersion : '0.0.0',
    // The policy projection carries no plugin `type`; the id namespace is the
    // stable identity and the management page does not need the kind column.
    type: 'plugin',
    state,
    trust: trustLabelFromTier(dto.trust),
    consentPending: install?.consent === false ? 1 : 0,
    installationId:
      typeof install?.installationId === 'string' && install.installationId.length > 0
        ? install.installationId
        : dto.installationId,
    capabilities: Array.isArray(dto.capabilities)
      ? dto.capabilities.filter((cap): cap is string => typeof cap === 'string')
      : [],
  };
}

export interface DashboardLoadResult {
  viewModel: DashboardViewModel;
  /** Raw station overview; stationId is not yet supplied by the gateway. */
  overview: OverviewSnapshot;
}

/**
 * Load both admin read surfaces and project them into the view model.
 * A successful call implies the D15 chain authorised an owner/admin scope;
 * otherwise {@link GatewayError} with kind `denied`/`unavailable` is thrown.
 */
export async function loadDashboard(transport: GatewayTransport): Promise<DashboardLoadResult> {
  const [overviewResp, pluginsResp] = await Promise.all([
    getJson<OverviewEnvelope>(transport, PATH_OVERVIEW),
    getJson<PluginsEnvelope>(transport, PATH_PLUGINS),
  ]);

  const overview = mapOverview(overviewResp.envelope.overview);
  const rows = (pluginsResp.envelope.plugins ?? [])
    .map(mapPolicyToRow)
    .filter((row): row is PluginRow => row !== null);

  // The gateway only issues admin.* scopes to owner/admin verified callers, so
  // a 2xx here is the server-side management signal. `projectDashboard` still
  // owns sorting and the consent queue projection.
  const viewModel = projectDashboard('admin', overview, rows);
  return { viewModel, overview };
}

export interface RevokeTarget {
  jti?: string;
  installationId?: string;
  pluginId?: string;
  pluginVersion?: string;
}

/** Revoke one D15 delegated token granularity (jti / installation / version). */
export async function revokeGrant(
  transport: GatewayTransport,
  target: RevokeTarget,
): Promise<ActionEnvelope> {
  const body: Record<string, string> = {};
  if (target.jti) body.jti = target.jti;
  if (target.installationId) body.installationId = target.installationId;
  if (target.pluginId) body.pluginId = target.pluginId;
  if (target.pluginVersion) body.pluginVersion = target.pluginVersion;
  if (Object.keys(body).length === 0) {
    throw new GatewayError('bad_response', 400, 'a revocation target is required');
  }
  return postJson<ActionEnvelope>(transport, PATH_REVOCATIONS, body);
}

export interface UninstallTarget {
  pluginId: string;
  pluginVersion?: string;
  installationId?: string;
}

/** Remove a catalog policy projection via the admin uninstall endpoint. */
export async function uninstallPolicy(
  transport: GatewayTransport,
  target: UninstallTarget,
): Promise<ActionEnvelope> {
  if (!target.pluginId) {
    throw new GatewayError('bad_response', 400, 'pluginId is required');
  }
  return postJson<ActionEnvelope>(transport, PATH_UNINSTALL, {
    pluginId: target.pluginId,
    pluginVersion: target.pluginVersion ?? '',
    installationId: target.installationId ?? '',
  });
}

export interface InstallPolicyTarget {
  pluginId: string;
  /** Station `installPolicyRequest.pluginVersion`; required server-side. */
  pluginVersion?: string;
  /** Station `installPolicyRequest.installationId`; required server-side. */
  installationId?: string;
}

/**
 * Register/upsert a verified plugin install policy through the admin
 * `POST /plugins/install` endpoint (capability `admin.plugins.install`).
 *
 * The Station handler's `buildCatalogEntry` rejects an empty `pluginId`,
 * `pluginVersion` or `installationId` with `400 invalid_policy`; this client
 * only fail-fasts on `pluginId` (mirroring {@link uninstallPolicy}) and leaves
 * the remaining validation to the server, whose `reason` is normalized into
 * the thrown {@link GatewayError}. Trust/capabilities/rules/install-state
 * fields are advanced policy inputs and intentionally not sent by the minimal
 * dashboard form.
 */
export async function installPolicy(
  transport: GatewayTransport,
  target: InstallPolicyTarget,
): Promise<ActionEnvelope> {
  if (!target.pluginId) {
    throw new GatewayError('bad_response', 400, 'pluginId is required');
  }
  return postJson<ActionEnvelope>(transport, PATH_INSTALL, {
    pluginId: target.pluginId,
    pluginVersion: target.pluginVersion ?? '',
    installationId: target.installationId ?? '',
  });
}

/** Adapt the applet-sdk network capability to the gateway transport. */
export function sdkNetworkTransport(sdkNetwork: {
  request: GatewayTransport['request'];
}): GatewayTransport {
  return {
    request: (options) => sdkNetwork.request(options),
  };
}
