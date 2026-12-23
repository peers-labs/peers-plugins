/**
 * Next-generation Dashboard — ReactLynx migration shell.
 *
 * The shell renders the complete 15-route catalog with a horizontally
 * scrollable chip navigation and a vertically scrolling content region, both
 * using the @lynx-js/lynx-ui ScrollView. Overview, Actors, and Nodes are
 * data-wired through an injected {@link DashboardBackend}; the other 12
 * routes render an honest migration-slice panel that lists the web source
 * page, API modules, complexity and required Lynx components without
 * fabricating data.
 *
 * No component in this tree calls `fetch`, imports React DOM packages, or
 * reaches the network directly.
 */

import { useEffect, useState } from '@lynx-js/react';
import { ScrollView } from '@lynx-js/lynx-ui';
import { sdk, type IdentityInfo } from '@peers-touch/applet-sdk';

import {
  DASHBOARD_ROUTE_CATALOG,
  findRouteEntry,
  type DashboardRouteEntry,
} from './route-catalog.ts';
import {
  errorMessage,
  projectActorRows,
  projectAuditLogRows,
  projectOverview,
  type ActorRowProjection,
  type AuditLogRowProjection,
  type DashboardBackend,
  type OverviewProjection,
} from './dashboard-data.ts';
import { ActorsRoute } from './ActorsRoute.tsx';
import { NodesRoute } from './NodesRoute.tsx';
import { SessionsRoute } from './SessionsRoute.tsx';
import { SubserversRoute } from './SubserversRoute.tsx';
import { SystemRoute } from './SystemRoute.tsx';
import { StorageRoute } from './StorageRoute.tsx';
import { LogsRoute } from './LogsRoute.tsx';
import { TransportRoute } from './TransportRoute.tsx';
import { RelayAttachmentsRoute } from './RelayAttachmentsRoute.tsx';
import { AccessGatesRoute } from './AccessGatesRoute.tsx';
import { SecurityRoute } from './SecurityRoute.tsx';
import { FederationRoute } from './FederationRoute.tsx';
import { AIRoute } from './AIRoute.tsx';
import { OSSRoute } from './OSSRoute.tsx';
import { fdStyles } from './full-dashboard.styles.ts';

export interface FullDashboardAppProps {
  backend: DashboardBackend;
}

function StatCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <view style={fdStyles.stat}>
      <text style={fdStyles.statValue}>{String(value)}</text>
      <text style={fdStyles.statLabel}>{label}</text>
      <text style={fdStyles.statSub}>{sub}</text>
    </view>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <view style={fdStyles.metaRow}>
      <text style={fdStyles.metaLabel}>{label}</text>
      <text style={mono ? fdStyles.metaMono : fdStyles.metaValue}>{value}</text>
    </view>
  );
}

function ActorListRow({ actor }: { actor: ActorRowProjection }) {
  return (
    <view style={fdStyles.listRow}>
      <view style={fdStyles.rowTop}>
        <text style={fdStyles.rowTitle}>{actor.displayName || 'Unnamed actor'}</text>
        {actor.username ? (
          <view style={fdStyles.badge}>
            <text style={fdStyles.badgeText}>{`@${actor.username}`}</text>
          </view>
        ) : null}
      </view>
      {actor.ptid ? <text style={fdStyles.rowMeta}>{actor.ptid}</text> : null}
      {actor.createdAt ? <text style={fdStyles.rowMeta}>{`Joined ${actor.createdAt}`}</text> : null}
    </view>
  );
}

function AuditLogListRow({ log }: { log: AuditLogRowProjection }) {
  return (
    <view style={fdStyles.listRow}>
      <view style={fdStyles.rowTop}>
        <text style={fdStyles.rowTitle}>{log.action || 'audit event'}</text>
        {log.username ? (
          <view style={fdStyles.badge}>
            <text style={fdStyles.badgeText}>{log.username}</text>
          </view>
        ) : null}
      </view>
      {log.resource ? <text style={fdStyles.rowMeta}>{log.resource}</text> : null}
      {log.createdAt ? <text style={fdStyles.rowMeta}>{log.createdAt}</text> : null}
    </view>
  );
}

type OverviewPhase = 'loading' | 'ready' | 'error';

function OverviewRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<OverviewPhase>('loading');
  const [stats, setStats] = useState<OverviewProjection | null>(null);
  const [actors, setActors] = useState<ActorRowProjection[]>([]);
  const [logs, setLogs] = useState<AuditLogRowProjection[]>([]);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setStats(null);
    setActors([]);
    setLogs([]);
    setError('');

    backend
      .getOverviewStats()
      .then((rawStats) => {
        if (cancelled) return;
        setStats(projectOverview(rawStats));
        setPhase('ready');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(errorMessage(reason));
        setPhase('error');
      });

    backend
      .getRecentActors(5)
      .then((rawActors) => {
        if (!cancelled) setActors(projectActorRows(rawActors));
      })
      .catch(() => {
        if (!cancelled) setActors([]);
      });

    backend
      .getRecentAuditLogs(8)
      .then((rawLogs) => {
        if (!cancelled) setLogs(projectAuditLogRows(rawLogs));
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      });

    return () => {
      cancelled = true;
    };
  }, [backend, reloadNonce]);

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading overview data…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || stats === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Overview data unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return overview statistics.'}
          </text>
          <view style={fdStyles.retryButton} bindtap={() => setReloadNonce((nonce) => nonce + 1)}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.statGrid}>
        <StatCard
          label="Actors"
          value={stats.actorsTotal}
          sub={`${stats.actorsActive} active · ${stats.actorsNewToday} new today`}
        />
        <StatCard label="Registered Nodes" value={stats.nodesRegistered} sub="P2P registry" />
        <StatCard
          label="Running Services"
          value={stats.subServersRunning}
          sub={`${stats.subServersTotal} total · ${stats.subServersStopped} stopped`}
        />
        <StatCard
          label="Total Posts"
          value={stats.postsTotal}
          sub={`${stats.postsToday} today · ${stats.commentsTotal} comments`}
        />
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Recent Actors</text>
        {actors.length === 0 ? (
          <text style={fdStyles.emptyText}>No recent actors</text>
        ) : (
          actors.map((actor, index) => (
            <ActorListRow key={`actor-${index}-${actor.ptid || actor.username}`} actor={actor} />
          ))
        )}
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Recent Activity</text>
        {logs.length === 0 ? (
          <text style={fdStyles.emptyText}>No recent audit activity</text>
        ) : (
          logs.map((log, index) => (
            <AuditLogListRow key={`audit-${index}-${log.id || log.action}`} log={log} />
          ))
        )}
      </view>
    </view>
  );
}

function MigrationSlicePanel({ entry }: { entry: DashboardRouteEntry }) {
  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.card}>
        <view style={fdStyles.rowTop}>
          <text style={fdStyles.cardTitle}>{entry.englishLabel}</text>
          <view style={fdStyles.badge}>
            <text style={fdStyles.badgeText}>{entry.chineseLabel}</text>
          </view>
        </view>

        <view style={fdStyles.migrationBanner}>
          <text style={fdStyles.migrationTitle}>Migration slice · shell only</text>
          <text style={fdStyles.migrationBody}>
            This route is registered in the Lynx route catalog. Its data table, form, or chart is
            ported in a later slice; no placeholder data is shown.
          </text>
        </view>

        <MetaRow label="Route id" value={entry.id} mono />
        <MetaRow label="Source page (web)" value={entry.sourcePage} mono />
        <MetaRow label="Primary API modules" value={entry.primaryApiModules.join(', ')} mono />
        <MetaRow label="Complexity" value={entry.complexity} />
        <MetaRow
          label="Lynx components needed"
          value={entry.lynxUiComponentsNeeded.join(', ')}
          mono
        />
        <MetaRow label="Migration status" value={entry.migrationStatus} />
      </view>
    </view>
  );
}

function shortSubject(subject: string): string {
  const parts = subject.split(':');
  const name = parts.length >= 4 ? parts[parts.length - 2] : '';
  const tail = parts[parts.length - 1] ?? subject;
  return name ? `${name}·${tail.slice(0, 6)}` : tail.slice(0, 10);
}

// Display-only identity chip. The host resolves/verifies the peers-touch
// identity; this never authorizes anything and stays silent when the host has
// no bound identity (e.g. standalone dev harness).
function IdentityChip() {
  const [identity, setIdentity] = useState<IdentityInfo | null>(null);
  useEffect(() => {
    let alive = true;
    sdk.identity
      .get()
      .then((value) => {
        if (alive) setIdentity(value);
      })
      .catch(() => {
        /* host without identity capability: render nothing */
      });
    return () => {
      alive = false;
    };
  }, []);
  if (!identity || !identity.subject) return null;
  const role = identity.role ? `${identity.role} · ` : '';
  return (
    <text style={fdStyles.brandSubtitle}>
      {`${role}${shortSubject(identity.subject)}`}
    </text>
  );
}

export function FullDashboardApp({ backend }: FullDashboardAppProps) {
  const [activeId, setActiveId] = useState<string>(DASHBOARD_ROUTE_CATALOG[0].id);
  const activeEntry = findRouteEntry(activeId) ?? DASHBOARD_ROUTE_CATALOG[0];

  return (
    <view style={fdStyles.root}>
      <view style={fdStyles.topBar}>
        <text style={fdStyles.brandTitle}>Next-generation Dashboard</text>
        <text style={fdStyles.brandSubtitle}>
          {'ReactLynx rewrite · Station gateway read model'}
        </text>
        <IdentityChip />
      </view>

      <ScrollView
        scrollviewId="dashboard-nav-scroll"
        scrollOrientation="horizontal"
        style={fdStyles.navScroll}
      >
        <view style={fdStyles.navRow}>
          {DASHBOARD_ROUTE_CATALOG.map((entry) => {
            const active = entry.id === activeEntry.id;
            return (
              <view
                key={entry.id}
                style={{ ...fdStyles.chip, ...(active ? fdStyles.chipActive : {}) }}
                bindtap={() => setActiveId(entry.id)}
              >
                <text
                  style={{ ...fdStyles.chipText, ...(active ? fdStyles.chipTextActive : {}) }}
                >
                  {entry.englishLabel}
                </text>
              </view>
            );
          })}
        </view>
      </ScrollView>

      <ScrollView
        scrollviewId="dashboard-content-scroll"
        scrollOrientation="vertical"
        style={fdStyles.contentScroll}
      >
        {activeEntry.id === 'overview' ? (
          <OverviewRoute backend={backend} />
        ) : activeEntry.id === 'actors' ? (
          <ActorsRoute backend={backend} />
        ) : activeEntry.id === 'nodes' ? (
          <NodesRoute backend={backend} />
        ) : activeEntry.id === 'sessions' ? (
          <SessionsRoute backend={backend} />
        ) : activeEntry.id === 'subservers' ? (
          <SubserversRoute backend={backend} />
        ) : activeEntry.id === 'system' ? (
          <SystemRoute backend={backend} />
        ) : activeEntry.id === 'storage' ? (
          <StorageRoute backend={backend} />
        ) : activeEntry.id === 'logs' ? (
          <LogsRoute backend={backend} />
        ) : activeEntry.id === 'transport' ? (
          <TransportRoute backend={backend} />
        ) : activeEntry.id === 'relay-attachments' ? (
          <RelayAttachmentsRoute backend={backend} />
        ) : activeEntry.id === 'access-gates' ? (
          <AccessGatesRoute backend={backend} />
        ) : activeEntry.id === 'security' ? (
          <SecurityRoute backend={backend} />
        ) : activeEntry.id === 'federation' ? (
          <FederationRoute backend={backend} />
        ) : activeEntry.id === 'ai' ? (
          <AIRoute backend={backend} />
        ) : activeEntry.id === 'oss' ? (
          <OSSRoute backend={backend} />
        ) : (
          <MigrationSlicePanel entry={activeEntry} />
        )}
      </ScrollView>
    </view>
  );
}
