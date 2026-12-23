/**
 * OSS route for the ReactLynx Dashboard.
 *
 * Real read models from the gateway: aggregate usage, bucket inventory and
 * recent audit events. It also wires the minimum bucket lifecycle commands
 * through the gateway write surface: create bucket (`buckets/create`) and
 * delete bucket (`buckets/delete`, force only after the explicit second
 * confirm). Object upload/multipart management stays on the full OSS surface.
 */

import { useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  isNonNegativeWholeNumber,
  OSS_BUCKET_VISIBILITY_OPTIONS,
  parseQuotaBytes,
  parseTTLDays,
  projectOSSAudit,
  projectOSSBuckets,
  projectOSSUsage,
  validateOSSBucketName,
  type DashboardBackend,
  type OSSAuditProjection,
  type OSSBucketProjection,
  type OSSBucketVisibility,
  type OSSUsageProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';
import { OSSUploadCard } from './OSSUploadCard.tsx';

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

  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [bucketName, setBucketName] = useState('');
  const [visibility, setVisibility] = useState<OSSBucketVisibility>('private');
  const [quotaText, setQuotaText] = useState('');
  const [ttlText, setTtlText] = useState('');
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  const [busyKey, setBusyKey] = useState('');
  const [confirmDeleteBucket, setConfirmDeleteBucket] = useState('');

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

  const reload = () => setReloadNonce((n) => n + 1);

  const handleCreateBucket = () => {
    setFormError('');
    setNotice('');
    setActionError('');
    const name = bucketName.trim();
    const nameError = validateOSSBucketName(name);
    if (nameError) {
      setFormError(nameError);
      return;
    }
    const quotaRaw = quotaText.trim();
    if (quotaRaw.length > 0 && !isNonNegativeWholeNumber(quotaRaw)) {
      setFormError('Quota bytes must be a non-negative whole number, or leave blank for unlimited.');
      return;
    }
    const ttlRaw = ttlText.trim();
    if (ttlRaw.length > 0 && !isNonNegativeWholeNumber(ttlRaw)) {
      setFormError('TTL days must be a non-negative whole number, or leave blank for no TTL.');
      return;
    }
    setCreating(true);
    backend
      .createOSSBucket({
        name,
        defaultVisibility: visibility,
        ...(quotaRaw.length > 0 ? { quotaBytes: parseQuotaBytes(quotaRaw) } : {}),
        ...(ttlRaw.length > 0 ? { ttlDays: parseTTLDays(ttlRaw) } : {}),
      })
      .then(() => {
        setBucketName('');
        setQuotaText('');
        setTtlText('');
        setVisibility('private');
        setNotice(`Bucket ${name} created.`);
        reload();
      })
      .catch((reason: unknown) => setFormError(errorMessage(reason)))
      .finally(() => setCreating(false));
  };

  const handleDeleteBucket = (bucket: OSSBucketProjection) => {
    if (confirmDeleteBucket !== bucket.id) {
      setConfirmDeleteBucket(bucket.id);
      setActionError('');
      setNotice('');
      return;
    }
    setConfirmDeleteBucket('');
    setBusyKey(`delete-bucket-${bucket.id}`);
    setActionError('');
    // The second click is the explicit confirm; force lets the Station remove
    // a non-empty bucket after that confirmation.
    backend
      .deleteOSSBucket(bucket.id, true)
      .then(() => {
        setNotice(`Bucket ${bucket.name || bucket.id} deleted.`);
        reload();
      })
      .catch((reason: unknown) => setActionError(errorMessage(reason)))
      .finally(() => setBusyKey(''));
  };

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
          <view style={fdStyles.retryButton} bindtap={reload}>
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

      <OSSUploadCard buckets={buckets} onUploaded={reload} />

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Create bucket</text>
        <Input
          style={fdStyles.searchInput}
          placeholder="Bucket name (max 120 characters)"
          value={bucketName}
          onInput={(v: string) => setBucketName(v)}
        />
        <view style={fdStyles.navRow}>
          {OSS_BUCKET_VISIBILITY_OPTIONS.map((option) => (
            <view
              key={option}
              style={{ ...fdStyles.chip, ...(visibility === option ? fdStyles.chipActive : {}) }}
              bindtap={() => setVisibility(option)}
            >
              <text style={visibility === option ? fdStyles.chipTextActive : fdStyles.chipText}>{option}</text>
            </view>
          ))}
        </view>
        <Input
          style={fdStyles.searchInput}
          placeholder="Quota bytes (optional, 0 = unlimited)"
          value={quotaText}
          onInput={(v: string) => setQuotaText(v)}
        />
        <Input
          style={fdStyles.searchInput}
          placeholder="TTL days (optional, 0 = no TTL)"
          value={ttlText}
          onInput={(v: string) => setTtlText(v)}
        />
        {formError ? <text style={fdStyles.statusTextDanger}>{formError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button
            style={creating ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton}
            onClick={creating ? undefined : handleCreateBucket}
          >
            <text style={fdStyles.primaryButtonText}>{creating ? 'Creating…' : 'Create bucket'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}
      {actionError ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusTextDanger}>{actionError}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Buckets</text>
        {buckets.length === 0 ? (
          <text style={fdStyles.emptyText}>No buckets.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {buckets.map((bucket) => {
              const armed = confirmDeleteBucket === bucket.id;
              const deleting = busyKey === `delete-bucket-${bucket.id}`;
              return (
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
                      bucket.quotaBytes ? `quota ${formatBytes(bucket.quotaBytes)}` : '',
                      bucket.ttlDays ? `TTL ${bucket.ttlDays}d` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </text>
                  {armed ? (
                    <text style={fdStyles.statusTextWarn}>
                      {bucket.fileCount > 0
                        ? `Confirm delete? This bucket holds ${bucket.fileCount} file(s); force delete removes them.`
                        : 'Confirm delete this empty bucket?'}
                    </text>
                  ) : null}
                  {bucket.id ? (
                    <view style={fdStyles.searchActions}>
                      <Button
                        style={armed ? fdStyles.primaryButton : fdStyles.secondaryButton}
                        onClick={deleting ? undefined : () => handleDeleteBucket(bucket)}
                      >
                        <text style={fdStyles.secondaryButtonText}>
                          {deleting ? 'Deleting…' : armed ? 'Confirm delete' : 'Delete bucket'}
                        </text>
                      </Button>
                    </view>
                  ) : null}
                </view>
              );
            })}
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
