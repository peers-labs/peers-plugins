/**
 * Route catalog for the ReactLynx Dashboard.
 *
 * The catalog is the single migration ledger shared by the Lynx navigation,
 * the migration-slice panels, and node:test. It is metadata only: no React
 * DOM page code is imported or copied into the Lynx bundle.
 *
 * `sourcePage` and `primaryApiModules` preserve the original Station React
 * Web source paths as migration provenance. The legacy in-plugin `web/` copy
 * was removed; the authoritative Station web tree was deleted as well, so these
 * strings are historical references, not files resolved at build time.
 */

export type DashboardRouteComplexity = 'simple' | 'table' | 'form' | 'chart' | 'mixed';

export type DashboardMigrationStatus = 'shell' | 'data-wired' | 'pending';

export interface DashboardRouteEntry {
  /** Stable route id; matches the original Web `PAGES` values and the hash route. */
  id: string;
  englishLabel: string;
  chineseLabel: string;
  /** Original React web page entry path as migration provenance (not resolved locally). */
  sourcePage: string;
  /** Primary original `web/src/api` modules feeding the page, as migration provenance. */
  primaryApiModules: readonly string[];
  complexity: DashboardRouteComplexity;
  /** Lynx native elements or @lynx-js/lynx-ui components the port needs. */
  lynxUiComponentsNeeded: readonly string[];
  migrationStatus: DashboardMigrationStatus;
}

export const DASHBOARD_ROUTE_CATALOG: readonly DashboardRouteEntry[] = [
  {
    id: 'overview',
    englishLabel: 'Overview',
    chineseLabel: '总览',
    sourcePage: 'pages/OverviewPage.tsx',
    primaryApiModules: ['api/overview.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['scroll-view', 'view', 'text', 'stat-card', 'list'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'actors',
    englishLabel: 'Actors',
    chineseLabel: '行为主体',
    sourcePage: 'pages/ActorsPage.tsx',
    primaryApiModules: ['api/actors.ts'],
    complexity: 'table',
    lynxUiComponentsNeeded: ['scroll-view', 'input', 'button', 'view', 'text'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'sessions',
    englishLabel: 'Sessions',
    chineseLabel: '会话',
    sourcePage: 'pages/SessionsPage.tsx',
    primaryApiModules: ['api/system.ts'],
    complexity: 'table',
    lynxUiComponentsNeeded: ['list', 'button', 'confirm-action', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'nodes',
    englishLabel: 'Nodes',
    chineseLabel: '节点',
    sourcePage: 'pages/NodesPage.tsx',
    primaryApiModules: ['api/nodes.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['stat-card', 'list', 'tag', 'button'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'subservers',
    englishLabel: 'Sub-servers',
    chineseLabel: '子服务',
    sourcePage: 'pages/SubServersPage.tsx',
    primaryApiModules: ['api/system.ts'],
    complexity: 'table',
    lynxUiComponentsNeeded: ['list', 'status-badge', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'storage',
    englishLabel: 'Storage',
    chineseLabel: '存储',
    sourcePage: 'pages/StoragePage.tsx',
    primaryApiModules: ['api/storage.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['stat-card', 'description-list', 'list', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'oss',
    englishLabel: 'OSS',
    chineseLabel: '对象存储',
    sourcePage: 'pages/OSSPage.tsx',
    primaryApiModules: ['api/oss.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['tabs', 'list', 'input', 'dialog', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'security',
    englishLabel: 'Security',
    chineseLabel: '安全',
    sourcePage: 'pages/SecurityPage.tsx',
    primaryApiModules: ['api/admins.ts', 'api/auth.ts', 'api/system.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['tabs', 'list', 'form', 'input', 'dialog', 'button'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'system',
    englishLabel: 'System',
    chineseLabel: '系统',
    sourcePage: 'pages/SystemPage.tsx',
    primaryApiModules: ['api/system.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['tabs', 'description-list', 'list', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'logs',
    englishLabel: 'Logs',
    chineseLabel: '日志',
    sourcePage: 'pages/LogsPage.tsx',
    primaryApiModules: ['api/system.ts'],
    complexity: 'table',
    lynxUiComponentsNeeded: ['input', 'list', 'tag'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'transport',
    englishLabel: 'Transport',
    chineseLabel: '传输',
    sourcePage: 'pages/TransportPage.tsx',
    primaryApiModules: ['api/friendChatDebug.ts'],
    complexity: 'simple',
    lynxUiComponentsNeeded: ['card', 'tag', 'spin'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'relay-attachments',
    englishLabel: 'Relay Attachments',
    chineseLabel: '中继附件',
    sourcePage: 'pages/RelayAttachmentsPage.tsx',
    primaryApiModules: ['api/relayAttachments.ts'],
    complexity: 'table',
    lynxUiComponentsNeeded: ['list', 'tag', 'button'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'access-gates',
    englishLabel: 'Access Gates',
    chineseLabel: '访问门禁',
    sourcePage: 'pages/AccessGatesPage.tsx',
    primaryApiModules: ['api/accessGates.ts'],
    complexity: 'form',
    lynxUiComponentsNeeded: ['list', 'form', 'input', 'select', 'button', 'dialog'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'ai',
    englishLabel: 'AI',
    chineseLabel: 'AI 服务',
    sourcePage: 'pages/AIPage.tsx',
    primaryApiModules: ['api/ai.ts', 'api/providerPlugins.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['tabs', 'form', 'input', 'select', 'dialog', 'list', 'button'],
    migrationStatus: 'data-wired',
  },
  {
    id: 'federation',
    englishLabel: 'Federation',
    chineseLabel: '联邦',
    sourcePage: 'pages/FederationPage.tsx',
    primaryApiModules: ['api/federation.ts'],
    complexity: 'mixed',
    lynxUiComponentsNeeded: ['list', 'form', 'input', 'dialog', 'button', 'tag'],
    migrationStatus: 'data-wired',
  },
];

export function findRouteEntry(id: string): DashboardRouteEntry | undefined {
  return DASHBOARD_ROUTE_CATALOG.find((entry) => entry.id === id);
}
