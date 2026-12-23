/**
 * Federation route for the ReactLynx Dashboard.
 *
 * Lists managed federations and their member stations through the gateway and
 * wires create / join / leave / delete commands. All data comes from the
 * injected backend; the federation control plane is the same ManagementPort
 * the legacy Dashboard uses.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectFederations,
  projectMemberStations,
  type DashboardBackend,
  type FederationProjection,
  type MemberStationProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type FederationPhase = 'loading' | 'ready' | 'error';

function formatHeadSeq(value: string): string {
  return value || '0';
}

export function FederationRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<FederationPhase>('loading');
  const [federations, setFederations] = useState<FederationProjection[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [joinId, setJoinId] = useState('');
  const [joinEndpoint, setJoinEndpoint] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [expanded, setExpanded] = useState('');
  const [stations, setStations] = useState<Record<string, MemberStationProjection[]>>({});

  const load = useCallback(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .listFederations()
      .then((raw) => {
        if (cancelled) return;
        setFederations(projectFederations(raw));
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

  const runCommand = (key: string, command: () => Promise<unknown>, success: string) => {
    setBusy(key);
    setNotice('');
    command()
      .then(() => {
        setNotice(success);
        refresh();
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusy(''));
  };

  const handleCreate = () => {
    if (!name.trim()) {
      setError('Federation name is required.');
      return;
    }
    runCommand('create', () => backend.createFederation(name.trim(), description.trim()), 'Federation created.');
    setName('');
    setDescription('');
  };

  const handleJoin = () => {
    if (!joinId.trim() || !joinEndpoint.trim()) {
      setError('Federation id and endpoint are required.');
      return;
    }
    runCommand('join', () => backend.joinFederation(joinId.trim(), joinEndpoint.trim()), 'Join request sent.');
    setJoinId('');
    setJoinEndpoint('');
  };

  const toggleStations = (federationId: string) => {
    if (expanded === federationId) {
      setExpanded('');
      return;
    }
    setExpanded(federationId);
    if (stations[federationId]) return;
    backend
      .listFederationStations(federationId)
      .then((raw) => setStations((current) => ({ ...current, [federationId]: projectMemberStations(raw) })))
      .catch((reason: unknown) => setError(errorMessage(reason)));
  };

  const handleDelete = (federationId: string) => {
    if (confirmDelete !== federationId) {
      setConfirmDelete(federationId);
      return;
    }
    setConfirmDelete('');
    runCommand(`delete-${federationId}`, () => backend.deleteFederation(federationId), 'Federation deleted.');
  };

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading federations…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Federation unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The federation control plane is unavailable.'}</text>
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
        <text style={fdStyles.cardTitle}>Create federation</text>
        <Input style={fdStyles.searchInput} placeholder="Name" value={name} onInput={(v: string) => setName(v)} />
        <Input style={fdStyles.searchInput} placeholder="Description (optional)" value={description} onInput={(v: string) => setDescription(v)} />
        <view style={fdStyles.searchActions}>
          <Button style={fdStyles.primaryButton} onClick={busy === 'create' ? undefined : handleCreate}>
            <text style={fdStyles.primaryButtonText}>{busy === 'create' ? 'Creating…' : 'Create'}</text>
          </Button>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Join federation</text>
        <Input style={fdStyles.searchInput} placeholder="Federation ID" value={joinId} onInput={(v: string) => setJoinId(v)} />
        <Input style={fdStyles.searchInput} placeholder="Federation endpoint" value={joinEndpoint} onInput={(v: string) => setJoinEndpoint(v)} />
        <view style={fdStyles.searchActions}>
          <Button style={fdStyles.secondaryButton} onClick={busy === 'join' ? undefined : handleJoin}>
            <text style={fdStyles.secondaryButtonText}>{busy === 'join' ? 'Joining…' : 'Join'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Federations</text>
        <text style={fdStyles.cardHint}>{federations.length} federation(s)</text>
        {federations.length === 0 ? (
          <text style={fdStyles.emptyText}>No federations managed by this station.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {federations.map((fed) => (
              <view key={fed.federationId} style={fdStyles.actorCard}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{fed.name || fed.federationId}</text>
                  <text style={fdStyles.statusText}>{fed.status || 'unknown'}</text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[fed.myRole, `${fed.memberStationCount} stations`, `head ${formatHeadSeq(fed.headSeq)}`].filter(Boolean).join(' · ')}
                </text>
                {fed.description ? <text style={fdStyles.rowMeta}>{fed.description}</text> : null}
                <text style={fdStyles.rowMeta}>{fed.federationId}</text>

                <view style={fdStyles.searchActions}>
                  <Button style={fdStyles.secondaryButton} onClick={() => toggleStations(fed.federationId)}>
                    <text style={fdStyles.secondaryButtonText}>{expanded === fed.federationId ? 'Hide stations' : 'Stations'}</text>
                  </Button>
                  {fed.canLeave ? (
                    <Button
                      style={fdStyles.secondaryButton}
                      onClick={() => runCommand(`leave-${fed.federationId}`, () => backend.leaveFederation(fed.federationId), 'Leave requested.')}
                    >
                      <text style={fdStyles.secondaryButtonText}>Leave</text>
                    </Button>
                  ) : null}
                  <Button
                    style={confirmDelete === fed.federationId ? fdStyles.primaryButton : fdStyles.secondaryButton}
                    onClick={() => handleDelete(fed.federationId)}
                  >
                    <text style={fdStyles.secondaryButtonText}>{confirmDelete === fed.federationId ? 'Confirm delete' : 'Delete'}</text>
                  </Button>
                </view>

                {expanded === fed.federationId ? (
                  <view style={fdStyles.nodeChipRow}>
                    {(stations[fed.federationId] ?? []).length === 0 ? (
                      <text style={fdStyles.emptyText}>No member stations reported.</text>
                    ) : (
                      stations[fed.federationId].map((station) => (
                        <view key={station.stationPeerId} style={fdStyles.listRow}>
                          <text style={fdStyles.rowTitle}>{station.stationName || station.stationPeerId}</text>
                          <text style={fdStyles.rowMeta}>
                            {[station.status, station.syncStatus, station.stationUrl].filter(Boolean).join(' · ')}
                          </text>
                        </view>
                      ))
                    )}
                  </view>
                ) : null}
              </view>
            ))}
          </view>
        )}
      </view>
    </view>
  );
}
