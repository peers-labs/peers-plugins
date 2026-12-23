/**
 * Nodes route for the ReactLynx Dashboard.
 *
 * The route is read-only and server-driven through
 * {@link DashboardBackend.getNodesOverview}. It renders persisted peers and
 * live registry registrations from the Station BFF and never fabricates node
 * rows when the registry is empty or unavailable.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectNodesOverview,
  type DashboardBackend,
  type NodeRegistrationProjection,
  type NodesOverviewProjection,
  type PersistedPeerProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type NodesPhase = 'loading' | 'ready' | 'error';

function NodeMetric({ value, label, hint }: { value: number; label: string; hint: string }) {
  return (
    <view style={fdStyles.metric}>
      <text style={fdStyles.metricValue}>{String(value)}</text>
      <text style={fdStyles.metricLabel}>{label}</text>
      <text style={fdStyles.statSub}>{hint}</text>
    </view>
  );
}

function AddressLine({ type, address }: { type: string; address: string }) {
  return (
    <view style={fdStyles.nodeAddressRow}>
      {type ? (
        <view style={fdStyles.badge}>
          <text style={fdStyles.badgeText}>{type}</text>
        </view>
      ) : null}
      <text style={fdStyles.rowMeta}>{address}</text>
    </view>
  );
}

function PersistedPeerCard({ peer }: { peer: PersistedPeerProjection }) {
  return (
    <view style={fdStyles.actorCard}>
      <view style={fdStyles.actorHeader}>
        <view style={fdStyles.actorIdentity}>
          <view style={fdStyles.actorNameLine}>
            <text style={fdStyles.actorName}>{peer.name || peer.peerId || `Peer #${peer.id}`}</text>
            {peer.version ? (
              <view style={fdStyles.badge}>
                <text style={fdStyles.badgeText}>{peer.version}</text>
              </view>
            ) : null}
          </view>
          {peer.peerId ? <text style={fdStyles.actorPtid}>{peer.peerId}</text> : null}
        </view>
      </view>

      {peer.addresses.length === 0 ? (
        <text style={fdStyles.emptyText}>No known addresses</text>
      ) : (
        <view style={fdStyles.listStack}>
          {peer.addresses.map((address, index) => (
            <AddressLine
              key={`${address.type}-${address.address}-${index}`}
              type={address.type}
              address={address.address}
            />
          ))}
        </view>
      )}

      {peer.updatedAt ? <text style={fdStyles.rowMeta}>{`Updated ${peer.updatedAt}`}</text> : null}
    </view>
  );
}

function RegistrationCard({ registration }: { registration: NodeRegistrationProjection }) {
  return (
    <view style={fdStyles.actorCard}>
      <view style={fdStyles.actorHeader}>
        <view style={fdStyles.actorIdentity}>
          <view style={fdStyles.actorNameLine}>
            <text style={fdStyles.actorName}>
              {registration.name || registration.id || 'Unnamed registration'}
            </text>
            {registration.type ? (
              <view style={fdStyles.statusBadgeActive}>
                <text style={fdStyles.statusText}>{registration.type}</text>
              </view>
            ) : null}
          </view>
          {registration.id ? <text style={fdStyles.actorPtid}>{registration.id}</text> : null}
        </view>
        {registration.ttlSeconds > 0 ? (
          <text style={fdStyles.rowMeta}>{`TTL ${registration.ttlSeconds}s`}</text>
        ) : null}
      </view>

      {registration.namespaces.length > 0 ? (
        <view style={fdStyles.nodeChipRow}>
          {registration.namespaces.map((namespace, index) => (
            <view key={`${namespace}-${index}`} style={fdStyles.badge}>
              <text style={fdStyles.badgeText}>{namespace}</text>
            </view>
          ))}
        </view>
      ) : null}

      {registration.addresses.length === 0 ? (
        <text style={fdStyles.emptyText}>No registered addresses</text>
      ) : (
        <view style={fdStyles.listStack}>
          {registration.addresses.map((address, index) => (
            <text key={`${address}-${index}`} style={fdStyles.rowMeta}>{address}</text>
          ))}
        </view>
      )}

      {registration.metadata.length > 0 ? (
        <view style={fdStyles.listStack}>
          {registration.metadata.map((entry, index) => (
            <view key={`${entry.key}-${index}`} style={fdStyles.metaRow}>
              <text style={fdStyles.metaLabel}>{entry.key}</text>
              <text style={fdStyles.metaMono}>{entry.value}</text>
            </view>
          ))}
        </view>
      ) : null}
    </view>
  );
}

export function NodesRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<NodesPhase>('loading');
  const [overview, setOverview] = useState<NodesOverviewProjection | null>(null);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');

    backend
      .getNodesOverview()
      .then((rawOverview) => {
        if (cancelled) return;
        setOverview(projectNodesOverview(rawOverview));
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
          <text style={fdStyles.cardHint}>Loading nodes…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || overview === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Nodes unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return the node overview.'}
          </text>
          <view style={fdStyles.retryButton} bindtap={() => setReloadNonce((nonce) => nonce + 1)}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.statGrid}>
        <NodeMetric
          value={overview.persisted.length}
          label="Persisted peers"
          hint="Known by the Station peer store"
        />
        <NodeMetric
          value={overview.registrations.length}
          label="Live registrations"
          hint="Current process registry"
        />
      </view>

      <view style={fdStyles.toolbarRow}>
        <text style={fdStyles.toolbarText}>Persisted Peers</text>
        <view style={fdStyles.secondaryButton} bindtap={() => setReloadNonce((nonce) => nonce + 1)}>
          <text style={fdStyles.secondaryButtonText}>Refresh</text>
        </view>
      </view>

      {overview.persisted.length === 0 ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.emptyText}>No persisted peers.</text>
        </view>
      ) : (
        <view style={fdStyles.listStack}>
          {overview.persisted.map((peer, index) => (
            <PersistedPeerCard
              key={`peer-${peer.id}-${peer.peerId || peer.name}-${index}`}
              peer={peer}
            />
          ))}
        </view>
      )}

      <view style={fdStyles.toolbarRow}>
        <text style={fdStyles.toolbarText}>Live Registrations</text>
      </view>

      {overview.registrations.length === 0 ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.emptyText}>
            No live registrations. The registry may be empty or unavailable.
          </text>
        </view>
      ) : (
        <view style={fdStyles.listStack}>
          {overview.registrations.map((registration, index) => (
            <RegistrationCard
              key={`registration-${registration.id || registration.name}-${index}`}
              registration={registration}
            />
          ))}
        </view>
      )}
    </view>
  );
}
