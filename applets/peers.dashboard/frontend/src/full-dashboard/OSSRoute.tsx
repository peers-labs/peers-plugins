/**
 * OSS route for the ReactLynx Dashboard.
 *
 * Real read models from the gateway: aggregate usage, bucket inventory and
 * recent audit events. Bucket/object mutation and multipart upload remain on
 * the full OSS management surface; this route proves the applet is driven by
 * live Station OSS data rather than placeholders.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectOSSAudit,
  projectOSSBuckets,
  projectOSSUsage,
  type DashboardBackend,
  type OSSAuditProjection,
  type OSSBucketProjection,
  type OSSUsageProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type OSSPhase = 'loading' | 'ready' | 'error';

function formatBytes(value: number): string {
  if (!value) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 100 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
}

function formatTime(value: string): string {
  if (!value) return '—';
  return value.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', ' UTC');
}

export function OSSRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<OSSPhase>('loading');
  const [error, setError] = useState('');
  const [usage, setUsage] = useState<OSSUsageProjection | null>(null);
  const [buckets, setBuckets] = useState<OSSBucketProjection[]>([]);
  const [audit, setAudit] = useState<OSSAuditProjection[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    Promise.all([backend.getOSSUsage(), backend.listOSSBuckets(), backend.listOSSAudit(1, 20)])
      .then(([usageRaw, bucketsRaw, auditRaw]) => {
        if (cancelled) return;
        setUsage(projectOSSUsage(usageRaw));
        setBuckets(projectOSSBuckets(bucketsRaw));
        setAudit(projectOSSAudit(auditRaw));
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
          <text style={fdStyles.cardHint}>Loading object storage…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Object storage unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The OSS service is unavailable.'}</text>
          <view style={fdStyles.retryButton} bindtap={() => setReloadNonce((n) => n + 1)}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.statGrid}>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{usage?.bucketCount ?? buckets.length}</text>
          <text style={fdStyles.statLabel}>Buckets</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{usage?.totalFiles ?? 0}</text>
          <text style={fdStyles.statLabel}>Files</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{formatBytes(usage?.totalBytes ?? 0)}</text>
          <text style={fdStyles.statLabel}>Storage</text>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Buckets</text>
        {buckets.length === 0 ? (
          <text style={fdStyles.emptyText}>No buckets.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {buckets.map((bucket) => (
              <view key={bucket.id || bucket.name} style={fdStyles.listRow}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{bucket.name || bucket.id}</text>
                  <text style={fdStyles.badgeText}>{bucket.visibility || bucket.kind || 'private'}</text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[
                    bucket.kind,
                    `${bucket.fileCount} files`,
                    formatBytes(bucket.usedBytes),
                    bucket.ttlDays ? `TTL ${bucket.ttlDays}d` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </text>
              </view>
            ))}
          </view>
        )}
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Recent audit events</text>
        {audit.length === 0 ? (
          <text style={fdStyles.emptyText}>No recent OSS audit events.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {audit.map((event) => (
              <view key={event.id} style={fdStyles.listRow}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{event.action || 'event'}</text>
                  <text style={event.outcome === 'ok' ? fdStyles.statusText : fdStyles.statusTextWarn}>
                    {event.outcome || '—'}
                  </text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[event.fileKey, event.bucketId, event.actorPTID, formatTime(event.ts)].filter(Boolean).join(' · ')}
                </text>
              </view>
            ))}
          </view>
        )}
      </view>
    </view>
  );
}
