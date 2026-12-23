/**
 * Storage route for the ReactLynx Dashboard.
 *
 * Renders database driver, connection-pool stats and per-table row counts
 * from `GET /extensibility/dashboard/storage/info`. Pure projection; no
 * direct network access.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectStorageInfo,
  type DashboardBackend,
  type StorageInfoProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type StoragePhase = 'loading' | 'ready' | 'error';

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <view style={fdStyles.metaRow}>
      <text style={fdStyles.metaLabel}>{label}</text>
      <text style={fdStyles.metaValue}>{String(value || '—')}</text>
    </view>
  );
}

export function StorageRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<StoragePhase>('loading');
  const [info, setInfo] = useState<StorageInfoProjection | null>(null);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .getStorageInfo()
      .then((raw) => {
        if (cancelled) return;
        setInfo(projectStorageInfo(raw));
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
  }, [backend, reloadNonce]);

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading storage information…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || info === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Storage info unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return storage info.'}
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

  const pool = info.pool;

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.statGrid}>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{info.driver || '—'}</text>
          <text style={fdStyles.statLabel}>Driver</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{pool ? pool.open : '—'}</text>
          <text style={fdStyles.statLabel}>Open conns</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{pool ? pool.inUse : '—'}</text>
          <text style={fdStyles.statLabel}>In use</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{pool ? pool.idle : '—'}</text>
          <text style={fdStyles.statLabel}>Idle</text>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Connection pool</text>
        {pool ? (
          <>
            <InfoRow label="Max open" value={pool.maxOpen} />
            <InfoRow label="Open" value={pool.open} />
            <InfoRow label="In use" value={pool.inUse} />
            <InfoRow label="Idle" value={pool.idle} />
            <InfoRow label="Wait count" value={pool.waitCount} />
            <InfoRow label="Wait duration (ms)" value={pool.waitDurationMS} />
          </>
        ) : (
          <text style={fdStyles.cardHint}>No pool statistics reported.</text>
        )}
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Tables</text>
        {info.tables.length === 0 ? (
          <text style={fdStyles.emptyText}>No table counts available.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {info.tables.map((table) => (
              <view key={`${table.group}.${table.table}`} style={fdStyles.listRow}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{table.table || '—'}</text>
                  <text style={fdStyles.badgeText}>{table.rows.toLocaleString()} rows</text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[table.group, table.error].filter(Boolean).join(' · ') || 'public'}
                </text>
              </view>
            ))}
          </view>
        )}
      </view>
    </view>
  );
}
