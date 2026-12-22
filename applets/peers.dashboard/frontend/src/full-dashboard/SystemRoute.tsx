/**
 * System route for the ReactLynx Dashboard.
 *
 * Renders runtime/version/resource metrics from
 * `GET /extensibility/dashboard/system/info`. Pure projection; no direct
 * network access.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectSystemInfo,
  type DashboardBackend,
  type SystemInfoProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type SystemPhase = 'loading' | 'ready' | 'error';

function formatTime(value: string): string {
  if (!value) return '—';
  return value.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', ' UTC');
}

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <view style={fdStyles.metaRow}>
      <text style={fdStyles.metaLabel}>{label}</text>
      <text style={fdStyles.metaValue}>{String(value || '—')}</text>
    </view>
  );
}

export function SystemRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<SystemPhase>('loading');
  const [info, setInfo] = useState<SystemInfoProjection | null>(null);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .getSystemInfo()
      .then((raw) => {
        if (cancelled) return;
        setInfo(projectSystemInfo(raw));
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
          <text style={fdStyles.cardHint}>Loading system information…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || info === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>System info unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return system info.'}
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
      <view style={fdStyles.statGrid}>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{info.numGoroutine}</text>
          <text style={fdStyles.statLabel}>Goroutines</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{info.numCPU}</text>
          <text style={fdStyles.statLabel}>CPUs</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{info.memAllocMB}</text>
          <text style={fdStyles.statLabel}>Heap MB</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{info.gcCount}</text>
          <text style={fdStyles.statLabel}>GC runs</text>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Runtime</text>
        <InfoRow label="Go version" value={info.goVersion} />
        <InfoRow label="Hostname" value={info.hostname} />
        <InfoRow label="Listen address" value={info.listenAddr} />
        <InfoRow label="Started at" value={formatTime(info.startedAt)} />
        <InfoRow label="Memory sys (MB)" value={info.memSysMB} />
      </view>
    </view>
  );
}
