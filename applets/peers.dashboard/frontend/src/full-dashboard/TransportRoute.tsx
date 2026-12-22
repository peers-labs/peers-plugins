/**
 * Transport route for the ReactLynx Dashboard.
 *
 * Renders friend-chat transport counters from
 * `GET /extensibility/dashboard/transport/friend-chat-stats`. Pure
 * projection; no direct network access.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectFriendChatStats,
  type DashboardBackend,
  type FriendChatStatsProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type TransportPhase = 'loading' | 'ready' | 'error';

function formatTime(value: string): string {
  if (!value) return '—';
  return value.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', ' UTC');
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <view style={fdStyles.stat}>
      <text style={fdStyles.statValue}>{value.toLocaleString()}</text>
      <text style={fdStyles.statLabel}>{label}</text>
    </view>
  );
}

export function TransportRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<TransportPhase>('loading');
  const [stats, setStats] = useState<FriendChatStatsProjection | null>(null);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .getFriendChatStats()
      .then((raw) => {
        if (cancelled) return;
        setStats(projectFriendChatStats(raw));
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
          <text style={fdStyles.cardHint}>Loading transport statistics…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || stats === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Transport stats unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return transport stats.'}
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
        <Stat value={stats.sessions} label="Chat sessions" />
        <Stat value={stats.messages} label="Messages" />
        <Stat value={stats.friendRequests} label="Friend requests" />
        <Stat value={stats.outbox} label="Outbox" />
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Attachment relay</text>
        <view style={fdStyles.metaRow}>
          <text style={fdStyles.metaLabel}>Attachments</text>
          <text style={fdStyles.metaValue}>{stats.attachments.toLocaleString()}</text>
        </view>
        <view style={fdStyles.metaRow}>
          <text style={fdStyles.metaLabel}>Updated at</text>
          <text style={fdStyles.metaValue}>{formatTime(stats.updatedAt)}</text>
        </view>
      </view>
    </view>
  );
}
