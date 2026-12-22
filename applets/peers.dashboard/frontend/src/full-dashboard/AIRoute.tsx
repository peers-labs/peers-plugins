/**
 * AI route for the ReactLynx Dashboard.
 *
 * Presents the station AI provider catalog from
 * `GET /extensibility/dashboard/ai/providers`: provider status, credential
 * state, protocol/runtime and model list. Provider creation, credential
 * entry and policy editing remain on the full AI control plane because they
 * require the richer provider/credential/grant workflows; this surface is a
 * real read model, not fabricated data.
 */

import { useEffect, useState } from '@lynx-js/react';

import {
  errorMessage,
  projectAIProviders,
  type AIProviderProjection,
  type DashboardBackend,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type AIPhase = 'loading' | 'ready' | 'error';

function credentialTone(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized === 'configured' || normalized === 'ready' || normalized === 'valid' || normalized === 'ok') {
    return 'ok';
  }
  if (normalized === 'missing' || normalized === 'absent' || normalized === 'unset') return 'missing';
  return 'unknown';
}

export function AIRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<AIPhase>('loading');
  const [providers, setProviders] = useState<AIProviderProjection[]>([]);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .listAIProviders()
      .then((raw) => {
        if (cancelled) return;
        setProviders(projectAIProviders(raw));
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
          <text style={fdStyles.cardHint}>Loading AI providers…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>AI providers unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The AI provider service is unavailable.'}</text>
          <view style={fdStyles.retryButton} bindtap={() => setReloadNonce((n) => n + 1)}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  const enabledCount = providers.filter((provider) => provider.enabled).length;

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.statGrid}>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{providers.length}</text>
          <text style={fdStyles.statLabel}>Providers</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{enabledCount}</text>
          <text style={fdStyles.statLabel}>Enabled</text>
        </view>
        <view style={fdStyles.stat}>
          <text style={fdStyles.statValue}>{providers.reduce((sum, p) => sum + p.modelCount, 0)}</text>
          <text style={fdStyles.statLabel}>Models</text>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Provider catalog</text>
        {providers.length === 0 ? (
          <text style={fdStyles.emptyText}>No AI providers configured for this station.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {providers.map((provider) => (
              <view key={provider.id} style={fdStyles.actorCard}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{provider.name}</text>
                  <text style={provider.enabled ? fdStyles.statusText : fdStyles.statusTextWarn}>
                    {provider.enabled ? 'enabled' : 'disabled'}
                  </text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[provider.id, provider.protocol, provider.runtimeKind, provider.builtin ? 'builtin' : 'custom']
                    .filter(Boolean)
                    .join(' · ')}
                </text>
                {provider.baseUrl ? <text style={fdStyles.rowMeta}>{provider.baseUrl}</text> : null}
                <text
                  style={
                    credentialTone(provider.credentialStatus) === 'ok'
                      ? fdStyles.statusText
                      : credentialTone(provider.credentialStatus) === 'missing'
                        ? fdStyles.statusTextWarn
                        : fdStyles.rowMeta
                  }
                >
                  Credential: {provider.credentialStatus}
                </text>
                {provider.models.length > 0 ? (
                  <view style={fdStyles.nodeChipRow}>
                    {provider.models.slice(0, 12).map((model) => (
                      <text key={model.id} style={fdStyles.badgeText}>
                        {model.name}
                      </text>
                    ))}
                    {provider.models.length > 12 ? (
                      <text style={fdStyles.rowMeta}>+{provider.models.length - 12} more</text>
                    ) : null}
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
