/**
 * Sub-servers route for the ReactLynx Dashboard.
 *
 * Lists live in-process Station subservers from
 * `GET /extensibility/dashboard/system/subservers` through the injected
 * backend. Pure projection; no direct network access.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectSubserverRows,
  type DashboardBackend,
  type SubServerRowProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type SubserversPhase = 'loading' | 'ready' | 'error';

function statusTone(status: string): string {
  switch (status.trim().toLowerCase()) {
    case 'running':
    case 'healthy':
    case 'ok':
      return 'active';
    case 'stopped':
    case 'disabled':
      return 'danger';
    default:
      return 'warn';
  }
}

function SubserverCard({ item }: { item: SubServerRowProjection }) {
  const tone = statusTone(item.status);
  const badgeStyle =
    tone === 'active'
      ? fdStyles.statusBadgeActive
      : tone === 'danger'
        ? fdStyles.statusBadgeDanger
        : fdStyles.statusBadgeWarn;
  const textStyle =
    tone === 'active'
      ? fdStyles.statusText
      : tone === 'danger'
        ? fdStyles.statusTextDanger
        : fdStyles.statusTextWarn;
  return (
    <view style={fdStyles.listRow}>
      <view style={fdStyles.rowTop}>
        <text style={fdStyles.rowTitle}>{item.name || 'Unnamed subserver'}</text>
        {item.status ? (
          <view style={badgeStyle}>
            <text style={textStyle}>{item.status}</text>
          </view>
        ) : null}
      </view>
      {item.type ? <text style={fdStyles.rowMeta}>{`type ${item.type}`}</text> : null}
    </view>
  );
}

export function SubserversRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<SubserversPhase>('loading');
  const [rows, setRows] = useState<SubServerRowProjection[]>([]);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .getSubservers()
      .then((raw) => {
        if (cancelled) return;
        setRows(projectSubserverRows(raw));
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
          <text style={fdStyles.cardHint}>Loading sub-servers…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Sub-servers unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station backend did not return subservers.'}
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
          {`${rows.length} ${rows.length === 1 ? 'sub-server' : 'sub-servers'}`}
        </text>
      </view>
      {rows.length === 0 ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.emptyText}>No sub-servers registered.</text>
        </view>
      ) : (
        <view style={fdStyles.listStack}>
          {rows.map((item, index) => (
            <SubserverCard key={`sub-${index}-${item.name || item.type}`} item={item} />
          ))}
        </view>
      )}
    </view>
  );
}
