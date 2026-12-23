/**
 * Logs route for the ReactLynx Dashboard.
 *
 * Paginated audit-log viewer backed by
 * `GET /extensibility/dashboard/audit-logs`. Server-side pagination with a
 * client-side filter over the loaded page (matching the legacy Web page).
 * Pure projection; no direct network access.
 */

import { useEffect, useMemo, useState } from '@lynx-js/react';
import { Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectAuditLogPage,
  type AuditLogRowProjection,
  type DashboardBackend,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

const PAGE_SIZE = 30;

type LogsPhase = 'loading' | 'ready' | 'error';

function formatTime(value: string): string {
  if (!value) return '—';
  return value.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', ' UTC');
}

function matchesFilter(row: AuditLogRowProjection, term: string): boolean {
  if (!term) return true;
  return [row.username, row.action, row.resource, row.detail, row.ipAddress]
    .some((field) => field.toLowerCase().includes(term));
}

export function LogsRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<LogsPhase>('loading');
  const [rows, setRows] = useState<AuditLogRowProjection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .getAuditLogs(page, PAGE_SIZE)
      .then((raw) => {
        if (cancelled) return;
        const projected = projectAuditLogPage(raw);
        setRows(projected.items);
        setTotal(projected.total);
        setPhase('ready');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(errorMessage(reason));
        setPhase('error');
      });
    return () => {
      cancelled = true;
    };
  }, [backend, page, reloadNonce]);

  const filtered = useMemo(
    () => rows.filter((row) => matchesFilter(row, search.trim().toLowerCase())),
    [rows, search],
  );
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading audit logs…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Audit logs unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return audit logs.'}
          </text>
          <view
            style={fdStyles.retryButton}
            bindtap={() => setReloadNonce((nonce) => nonce + 1)}
          >
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.searchCard}>
        <Input
          style={fdStyles.searchInput}
          placeholder="Filter admin, action, resource, detail, IP…"
          value={search}
          onInput={(value: string) => setSearch(value)}
        />
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Audit logs</text>
        <text style={fdStyles.cardHint}>{total} entries · page {page}/{pageCount}</text>
        {filtered.length === 0 ? (
          <text style={fdStyles.emptyText}>No audit entries match.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {filtered.map((row) => (
              <view key={row.id || `${row.createdAt}-${row.action}`} style={fdStyles.listRow}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{row.username || '—'}</text>
                  <text style={fdStyles.badgeText}>{row.action || 'action'}</text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[row.resource, row.ipAddress, formatTime(row.createdAt)].filter(Boolean).join(' · ')}
                </text>
                {row.detail ? <text style={fdStyles.rowMeta}>{row.detail}</text> : null}
              </view>
            ))}
          </view>
        )}
      </view>

      <view style={fdStyles.pagerRow}>
        <view
          style={page <= 1 ? fdStyles.pagerButtonDisabled : fdStyles.pagerButton}
          bindtap={() => setPage((current) => Math.max(1, current - 1))}
        >
          <text style={fdStyles.pagerButtonText}>Previous</text>
        </view>
        <text style={fdStyles.pageIndicator}>{page} / {pageCount}</text>
        <view
          style={page >= pageCount ? fdStyles.pagerButtonDisabled : fdStyles.pagerButton}
          bindtap={() => setPage((current) => Math.min(pageCount, current + 1))}
        >
          <text style={fdStyles.pagerButtonText}>Next</text>
        </view>
      </view>
    </view>
  );
}
