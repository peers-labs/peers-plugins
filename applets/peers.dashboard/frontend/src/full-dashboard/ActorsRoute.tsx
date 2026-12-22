/**
 * Actors route for the ReactLynx Dashboard.
 *
 * The page is fully server-driven through {@link DashboardBackend.listActors}:
 * it renders the Station `GET /extensibility/dashboard/actors` payload
 * (`{ total, page, items: ActorDetail[] }`) and never invents rows. Search
 * text is held in an input state and only promoted to the applied query on
 * explicit Search button press or keyboard confirm, so typing does not fire
 * requests. Paging is 1-based and bounded by the server `total`.
 *
 * The component owns no fetch/JSON parsing beyond the injected backend and
 * projects payloads through the pure functions in `dashboard-data.ts`.
 */

import { useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';
import type { CSSProperties } from '@lynx-js/types';

import {
  errorMessage,
  projectActorDetailPage,
  type ActorDetailProjection,
  type DashboardBackend,
} from './dashboard-data.ts';
import { ActorMaintenanceActions } from './ActorMaintenanceActions.tsx';
import { fdStyles } from './full-dashboard.styles.ts';

const PAGE_SIZE = 20;

type ActorsPhase = 'loading' | 'ready' | 'error';

interface StatusTone {
  badge: CSSProperties;
  text: CSSProperties;
}

function statusTone(status: string): StatusTone {
  switch (status.trim().toLowerCase()) {
    case 'active':
    case 'online':
      return { badge: fdStyles.statusBadgeActive, text: fdStyles.statusText };
    case 'suspended':
    case 'disabled':
    case 'banned':
    case 'revoked':
      return { badge: fdStyles.statusBadgeDanger, text: fdStyles.statusTextDanger };
    case 'pending':
    case 'inactive':
      return { badge: fdStyles.statusBadgeWarn, text: fdStyles.statusTextWarn };
    default:
      return { badge: fdStyles.statusBadge, text: fdStyles.statusText };
  }
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <view style={fdStyles.metric}>
      <text style={fdStyles.metricValue}>{String(value)}</text>
      <text style={fdStyles.metricLabel}>{label}</text>
    </view>
  );
}

function ActorDetailCard({
  actor,
  backend,
  onMutated,
}: {
  actor: ActorDetailProjection;
  backend: DashboardBackend;
  onMutated: () => void;
}) {
  const tone = statusTone(actor.status);
  return (
    <view style={fdStyles.actorCard}>
      <view style={fdStyles.actorHeader}>
        <view style={fdStyles.actorIdentity}>
          <view style={fdStyles.actorNameLine}>
            <text style={fdStyles.actorName}>{actor.displayName || 'Unnamed actor'}</text>
            {actor.username ? (
              <text style={fdStyles.actorUsername}>{`@${actor.username}`}</text>
            ) : null}
          </view>
          {actor.email ? <text style={fdStyles.actorEmail}>{actor.email}</text> : null}
        </view>
        {actor.status ? (
          <view style={tone.badge}>
            <text style={tone.text}>{actor.status}</text>
          </view>
        ) : null}
      </view>

      {actor.ptid ? <text style={fdStyles.actorPtid}>{actor.ptid}</text> : null}
      {actor.summary ? <text style={fdStyles.actorSummary}>{actor.summary}</text> : null}

      <view style={fdStyles.metricsRow}>
        <Metric value={actor.followerCount} label="Followers" />
        <Metric value={actor.followingCount} label="Following" />
        <Metric value={actor.postCount} label="Posts" />
        <Metric value={actor.sessionCount} label="Sessions" />
      </view>

      <view style={fdStyles.actorDates}>
        {actor.createdAt ? (
          <text style={fdStyles.rowMeta}>{`Joined ${actor.createdAt}`}</text>
        ) : null}
        {actor.lastLoginAt ? (
          <text style={fdStyles.rowMeta}>{`Last login ${actor.lastLoginAt}`}</text>
        ) : null}
      </view>

      {actor.ptid ? (
        <ActorMaintenanceActions
          ptid={actor.ptid}
          backend={backend}
          onMutated={onMutated}
        />
      ) : null}
    </view>
  );
}

export function ActorsRoute({ backend }: { backend: DashboardBackend }) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [phase, setPhase] = useState<ActorsPhase>('loading');
  const [rows, setRows] = useState<ActorDetailProjection[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');

    backend
      .listActors({ page, pageSize: PAGE_SIZE, search: appliedSearch })
      .then((rawPage) => {
        if (cancelled) return;
        const projected = projectActorDetailPage(rawPage);
        setRows(projected.items);
        setTotal(projected.total);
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
  }, [backend, page, appliedSearch, reloadNonce]);

  const applySearch = (confirmedValue?: string) => {
    const next = (confirmedValue ?? searchInput).trim();
    setSearchInput(next);
    setAppliedSearch(next);
    setPage(1);
  };

  const resetSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.searchCard}>
        <view style={fdStyles.searchRow}>
          <Input
            style={fdStyles.searchInput}
            value={searchInput}
            placeholder="Search name, @username, email or PTID"
            confirmType="search"
            onInput={(value: string) => setSearchInput(value)}
            onConfirm={(value: string) => applySearch(value)}
          />
        </view>
        <view style={fdStyles.searchActions}>
          <Button style={fdStyles.primaryButton} onClick={applySearch}>
            <text style={fdStyles.primaryButtonText}>Search</text>
          </Button>
          <Button style={fdStyles.secondaryButton} onClick={resetSearch}>
            <text style={fdStyles.secondaryButtonText}>Reset</text>
          </Button>
        </view>
      </view>

      {phase === 'loading' ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading actors…</text>
        </view>
      ) : null}

      {phase === 'error' ? (
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Actors unavailable</text>
          <text style={fdStyles.errorBody}>
            {error || 'The Station dashboard backend did not return the actor list.'}
          </text>
          <view
            style={fdStyles.retryButton}
            bindtap={() => setReloadNonce((nonce) => nonce + 1)}
          >
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      ) : null}

      {phase === 'ready' ? (
        <view style={fdStyles.toolbarRow}>
          <text style={fdStyles.toolbarText}>
            {`${total} ${total === 1 ? 'actor' : 'actors'}${
              appliedSearch ? ` matching “${appliedSearch}”` : ''
            }`}
          </text>
          <text style={fdStyles.toolbarText}>{`Page ${page} / ${totalPages}`}</text>
        </view>
      ) : null}

      {phase === 'ready' && rows.length === 0 ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.emptyText}>
            {appliedSearch ? 'No actors match this search.' : 'No actors found.'}
          </text>
        </view>
      ) : null}

      {phase === 'ready' && rows.length > 0 ? (
        <view style={fdStyles.listStack}>
          {rows.map((actor, index) => (
            <ActorDetailCard
              key={`actor-${index}-${actor.ptid || actor.username || actor.email}`}
              actor={actor}
              backend={backend}
              onMutated={() => setReloadNonce((nonce) => nonce + 1)}
            />
          ))}
        </view>
      ) : null}

      {phase === 'ready' ? (
        <view style={fdStyles.pagerRow}>
          <Button
            disabled={!hasPrevious}
            style={{
              ...fdStyles.pagerButton,
              ...(hasPrevious ? {} : fdStyles.pagerButtonDisabled),
            }}
            onClick={() => {
              if (hasPrevious) setPage((current) => Math.max(1, current - 1));
            }}
          >
            <text style={fdStyles.pagerButtonText}>Previous</text>
          </Button>
          <text style={fdStyles.pageIndicator}>{`${page} / ${totalPages}`}</text>
          <Button
            disabled={!hasNext}
            style={{
              ...fdStyles.pagerButton,
              ...(hasNext ? {} : fdStyles.pagerButtonDisabled),
            }}
            onClick={() => {
              if (hasNext) setPage((current) => current + 1);
            }}
          >
            <text style={fdStyles.pagerButtonText}>Next</text>
          </Button>
        </view>
      ) : null}
    </view>
  );
}
