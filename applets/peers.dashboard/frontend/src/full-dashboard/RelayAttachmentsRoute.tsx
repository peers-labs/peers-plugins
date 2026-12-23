/**
 * Relay Attachments route for the ReactLynx Dashboard.
 *
 * Lists Station Relay attachments from
 * `GET /extensibility/dashboard/relay/attachments` and wires the lifecycle
 * commands (import invitation JSON, retry, two-step delete). All data comes
 * from the injected backend; the component owns only view state.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectRelayAttachments,
  type DashboardBackend,
  type RelayAttachmentProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type RelayPhase = 'loading' | 'ready' | 'error';

function stateTone(state: string): string {
  if (state === 'ready' || state === 'active' || state === 'connected') return 'active';
  if (state === 'failed' || state === 'error') return 'danger';
  return 'warn';
}

export function RelayAttachmentsRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<RelayPhase>('loading');
  const [rows, setRows] = useState<RelayAttachmentProjection[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const load = useCallback(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .listRelayAttachments()
      .then((raw) => {
        if (cancelled) return;
        setRows(projectRelayAttachments(raw));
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
  }, [backend]);

  useEffect(() => load(), [load, reloadNonce]);

  const refresh = () => setReloadNonce((nonce) => nonce + 1);

  const handleImport = () => {
    setImportError('');
    setNotice('');
    let invitation: unknown;
    try {
      invitation = JSON.parse(importText);
    } catch {
      setImportError('Invalid invitation JSON.');
      return;
    }
    setImporting(true);
    backend
      .importRelayAttachment(invitation)
      .then(() => {
        setImportText('');
        setNotice('Relay invitation imported.');
        refresh();
      })
      .catch((reason: unknown) => setImportError(errorMessage(reason)))
      .finally(() => setImporting(false));
  };

  const handleRetry = (id: string) => {
    setBusyId(id);
    setNotice('');
    backend
      .retryRelayAttachment(id)
      .then(() => {
        setNotice(`Retry requested for ${id}.`);
        refresh();
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyId(''));
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setBusyId(id);
    setConfirmDeleteId('');
    setNotice('');
    backend
      .deleteRelayAttachment(id)
      .then(() => {
        setNotice(`Deleted ${id}.`);
        refresh();
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyId(''));
  };

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading Relay attachments…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Relay attachments unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station Relay attachment service is unavailable.'}
          </text>
          <view style={fdStyles.retryButton} bindtap={refresh}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Import relay invitation</text>
        <view style={fdStyles.searchRow}>
          <Input
            style={fdStyles.searchInput}
            placeholder="Paste invitation JSON"
            value={importText}
            onInput={(value: string) => setImportText(value)}
          />
        </view>
        {importError ? <text style={fdStyles.statusTextDanger}>{importError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button
            style={importing ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton}
            onClick={importing ? undefined : handleImport}
          >
            <text style={fdStyles.primaryButtonText}>{importing ? 'Importing…' : 'Import'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Attachments</text>
        <text style={fdStyles.cardHint}>{rows.length} relay attachment(s)</text>
        {rows.length === 0 ? (
          <text style={fdStyles.emptyText}>No relay attachments registered.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {rows.map((row) => (
              <view key={row.relayPeerId} style={fdStyles.actorCard}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{row.label || row.relayPeerId}</text>
                  <text
                    style={
                      stateTone(row.state) === 'danger'
                        ? fdStyles.statusTextDanger
                        : stateTone(row.state) === 'warn'
                          ? fdStyles.statusTextWarn
                          : fdStyles.statusText
                    }
                  >
                    {row.state || 'unknown'}
                  </text>
                </view>
                <text style={fdStyles.rowMeta}>{row.relayPeerId}</text>
                <text style={fdStyles.rowMeta}>
                  {[row.controlOrigin, row.dialAddresses.join(', ')].filter(Boolean).join(' · ')}
                </text>
                {row.lastError ? <text style={fdStyles.statusTextDanger}>{row.lastError}</text> : null}
                <view style={fdStyles.searchActions}>
                  <Button
                    style={fdStyles.secondaryButton}
                    onClick={busyId === row.relayPeerId ? undefined : () => handleRetry(row.relayPeerId)}
                  >
                    <text style={fdStyles.secondaryButtonText}>Retry</text>
                  </Button>
                  <Button
                    style={
                      confirmDeleteId === row.relayPeerId
                        ? fdStyles.primaryButton
                        : fdStyles.secondaryButton
                    }
                    onClick={() => handleDelete(row.relayPeerId)}
                  >
                    <text style={fdStyles.secondaryButtonText}>
                      {confirmDeleteId === row.relayPeerId ? 'Confirm delete' : 'Delete'}
                    </text>
                  </Button>
                </view>
              </view>
            ))}
          </view>
        )}
      </view>
    </view>
  );
}
