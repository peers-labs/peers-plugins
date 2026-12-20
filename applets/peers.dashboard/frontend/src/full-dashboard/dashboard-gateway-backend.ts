import {
  GATEWAY_SERVICE,
  GatewayError,
  type GatewayTransport,
} from '../dashboard-gateway.ts';
import type { DashboardBackend } from './dashboard-data.ts';

export const PATH_DASHBOARD_OVERVIEW_STATS =
  '/api/v1/extensibility/dashboard/overview/stats';
export const PATH_DASHBOARD_RECENT_ACTORS =
  '/api/v1/extensibility/dashboard/overview/recent-actors';
export const PATH_DASHBOARD_RECENT_AUDIT_LOGS =
  '/api/v1/extensibility/dashboard/overview/recent-audit-logs';

interface DashboardEnvelope {
  allowed?: boolean;
  data?: unknown;
  items?: unknown;
  code?: string;
  reason?: string;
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
  let body: unknown = response.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      throw new GatewayError('bad_response', response.status, 'Dashboard gateway returned non-JSON response');
    }
  }
  const envelope = (body ?? {}) as DashboardEnvelope;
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

function withLimit(path: string, limit: number): string {
  return `${path}?limit=${Math.max(1, Math.min(100, Math.floor(limit) || 10))}`;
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
  };
}
