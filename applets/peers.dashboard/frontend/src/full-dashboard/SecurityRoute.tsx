/**
 * Security route for the ReactLynx Dashboard.
 *
 * Owners are peers-touch actors identified by PTID, not local password
 * accounts. The first installed user bootstraps the owner roster; this route
 * lists owners, grants owner to another PTID and revokes ownership with a
 * two-step confirm. The Station refuses to remove the last owner.
 *
 * Sessions and audit have dedicated routes. The applet holds a delegated
 * gateway token and never verifies credentials itself.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectOwners,
  type OwnerProjection,
  type DashboardBackend,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type SecurityPhase = 'loading' | 'ready' | 'error';

export function SecurityRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<SecurityPhase>('loading');
  const [owners, setOwners] = useState<OwnerProjection[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [ptid, setPtid] = useState('');
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);

  const [busyPtid, setBusyPtid] = useState('');
  const [confirmRemovePtid, setConfirmRemovePtid] = useState('');

  const load = useCallback(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .listOwners()
      .then((raw) => {
        if (cancelled) return;
        setOwners(projectOwners(raw));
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

  useEffect(() => load(), [load]);

  const refresh = () => load();

  const handleAdd = () => {
    setFormError('');
    setNotice('');
    const value = ptid.trim();
    if (!value) {
      setFormError('Owner PTID is required.');
      return;
    }
    setAdding(true);
    backend
      .addOwner(value)
      .then(() => {
        setPtid('');
        setNotice('Owner added.');
        load();
      })
      .catch((reason: unknown) => setFormError(errorMessage(reason)))
      .finally(() => setAdding(false));
  };

  const handleRemove = (owner: OwnerProjection) => {
    if (confirmRemovePtid !== owner.ptid) {
      setConfirmRemovePtid(owner.ptid);
      return;
    }
    setBusyPtid(owner.ptid);
    setConfirmRemovePtid('');
    backend
      .removeOwner(owner.ptid)
      .then(() => {
        setNotice('Owner removed.');
        load();
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyPtid(''));
  };

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading owners…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Owners unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The security service is unavailable.'}</text>
          <view style={fdStyles.retryButton} bindtap={refresh}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  const isLastOwner = owners.length <= 1;

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Add owner</text>
        <text style={fdStyles.cardHint}>
          Owners are Peers actors identified by PTID. The first installed user becomes the initial owner.
        </text>
        <Input
          style={fdStyles.searchInput}
          placeholder="Actor PTID (e.g. user:name:…)"
          value={ptid}
          onInput={(v: string) => setPtid(v)}
        />
        {formError ? <text style={fdStyles.statusTextDanger}>{formError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button style={adding ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={adding ? undefined : handleAdd}>
            <text style={fdStyles.primaryButtonText}>{adding ? 'Adding…' : 'Add owner'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Owners</text>
        <text style={fdStyles.cardHint}>{owners.length} owner(s)</text>
        {owners.length === 0 ? (
          <text style={fdStyles.emptyText}>No owners.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {owners.map((owner) => (
              <view key={owner.ptid} style={fdStyles.actorCard}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>Owner</text>
                  <text style={fdStyles.statusText}>active</text>
                </view>
                <text style={fdStyles.rowMeta}>{owner.ptid}</text>
                <view style={fdStyles.searchActions}>
                  <Button
                    style={confirmRemovePtid === owner.ptid ? fdStyles.primaryButton : fdStyles.secondaryButton}
                    onClick={busyPtid === owner.ptid || isLastOwner ? undefined : () => handleRemove(owner)}
                  >
                    <text style={fdStyles.secondaryButtonText}>
                      {isLastOwner
                        ? 'Last owner protected'
                        : confirmRemovePtid === owner.ptid
                          ? 'Confirm remove'
                          : 'Remove'}
                    </text>
                  </Button>
                </view>
              </view>
            ))}
          </view>
        )}
        {isLastOwner ? (
          <text style={fdStyles.cardHint}>At least one owner must remain to administer this Station.</text>
        ) : null}
      </view>
    </view>
  );
}
