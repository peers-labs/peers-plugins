/**
 * Sessions route for the ReactLynx Dashboard.
 *
 * Lists the global active-peer sessions from
 * `GET /extensibility/dashboard/sessions/active` through the injected backend.
 * It projects payloads via pure functions and owns only local interaction
 * state; it never fetches directly. Revoke is a separate write slice.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectSessionRows,
  type DashboardBackend,
  type SessionRowProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

const SESSION_LIMIT = 100;

type SessionsPhase = 'loading' | 'ready' | 'error';

function formatWhen(value: string): string {
  if (!value) return '—';
  return value.replace('T', ' ').replace(/\.\d+.*$/, '').replace('Z', ' UTC');
}

function SessionCard({ session }: { session: SessionRowProjection }) {
  const title = session.username || session.actorPtid || 'Unknown session';
  return (
    <view style={fdStyles.listRow}>
      <view style={fdStyles.rowTop}>
        <text style={fdStyles.rowTitle}>{title}</text>
        {session.deviceType ? (
          <view style={fdStyles.badge}>
            <text style={fdStyles.badgeText}>{session.deviceType}</text>
          </view>
        ) : null}
      </view>
      {session.actorPtid ? <text style={fdStyles.actorPtid}>{session.actorPtid}</text> : null}
      <text style={fdStyles.rowMeta}>
        {`IP ${session.ipAddress || '—'} · last active ${formatWhen(session.lastActiveAt)}`}
      </text>
      {session.sessionId ? <text style={fdStyles.rowMeta}>{`session ${session.sessionId}`}</text> : null}
    </view>
  );
}

export function SessionsRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<SessionsPhase>('loading');
  const [rows, setRows] = useState<SessionRowProjection[]>([]);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');

    backend
      .getActiveSessions(SESSION_LIMIT)
      .then((raw) => {
        if (cancelled) return;
        setRows(projectSessionRows(raw));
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
          <text style={fdStyles.cardHint}>Loading active sessions…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Sessions unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return active sessions.'}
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
      <view style={fdStyles.toolbarRow}>
        <text style={fdStyles.toolbarText}>
          {`${rows.length} active ${rows.length === 1 ? 'session' : 'sessions'}`}
        </text>
      </view>
      {rows.length === 0 ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.emptyText}>No active sessions.</text>
        </view>
      ) : (
        <view style={fdStyles.listStack}>
          {rows.map((session, index) => (
            <SessionCard
              key={`session-${index}-${session.sessionId || session.actorPtid}`}
              session={session}
            />
          ))}
        </view>
      )}
    </view>
  );
}
