/**
 * peers.dashboard — framework-agnostic view model for the two R4 pages.
 *
 * The lynx-web adapter renders these projections; this module contains no
 * Lynx/React dependency so the access and grouping rules stay testable.
 * All data comes from the D15 gateway admin endpoints; the applet never makes
 * trust decisions locally beyond rendering the gateway's verdict.
 */

export type AdminRole = 'owner' | 'admin' | 'member' | 'anonymous';

export interface OverviewSnapshot {
  stationId: string;
  pluginCount: number;
  enabledCount: number;
  pendingConsentCount: number;
  revokedTokenCount: number;
}

export interface PluginRow {
  id: string;
  name: string;
  version: string;
  type: string;
  state: 'installed' | 'enabled' | 'disabled';
  trust: 'L0-official' | 'L1-verified' | 'L2-community' | 'L3-untrusted';
  /** Host-kernel runtime count. The Station admin policy projection does not
   *  carry runtimes[], so the gateway mapper leaves this undefined and the UI
   *  omits the column rather than reporting a fabricated zero. */
  runtimeCount?: number;
  consentPending: number;
  /** Station catalog installation key used by revoke/uninstall actions. */
  installationId?: string;
  capabilities?: string[];
}

export interface DashboardViewModel {
  canManage: boolean;
  overview: OverviewSnapshot | null;
  plugins: PluginRow[];
  /** Plugins requiring per-binding consent, surfaced on the management page. */
  consentQueue: PluginRow[];
}

/** Owner/admin see management; everyone else gets a read-only/denied view. */
export function projectDashboard(
  role: AdminRole,
  overview: OverviewSnapshot | null,
  plugins: PluginRow[],
): DashboardViewModel {
  const canManage = role === 'owner' || role === 'admin';
  return {
    canManage,
    overview,
    plugins: [...plugins].sort((a, b) => a.id.localeCompare(b.id)),
    consentQueue: plugins.filter((plugin) => plugin.consentPending > 0),
  };
}

export function overviewCards(overview: OverviewSnapshot | null) {
  if (!overview) return [];
  return [
    { key: 'plugins', label: 'Plugins', value: overview.pluginCount },
    { key: 'enabled', label: 'Enabled', value: overview.enabledCount },
    { key: 'consent', label: 'Consent pending', value: overview.pendingConsentCount },
    { key: 'revoked', label: 'Revoked tokens', value: overview.revokedTokenCount },
  ] as const;
}
