/**
 * AI route for the ReactLynx Dashboard.
 *
 * Presents the station AI provider catalog from
 * `GET /extensibility/dashboard/ai/providers`: provider status, credential
 * state, protocol/runtime and model list. It also wires the minimum
 * configuration chain through the gateway write commands:
 * create provider (`providers/create`), set credential (`credentials/set` with
 * the simple `api_key` field) and create model (`models/create`). Provider and
 * credential deletion are available on each custom provider card.
 *
 * Provider update, policy and access grant editors stay as typed backend
 * methods on {@link DashboardBackend}; the compact applet form does not edit
 * optimistic versions or grant lists.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  parseContextWindow,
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
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [newProviderId, setNewProviderId] = useState('');
  const [newProviderName, setNewProviderName] = useState('');
  const [newProviderBaseUrl, setNewProviderBaseUrl] = useState('');
  const [providerFormError, setProviderFormError] = useState('');
  const [creatingProvider, setCreatingProvider] = useState(false);

  const [credentialProviderId, setCredentialProviderId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [credentialFormError, setCredentialFormError] = useState('');
  const [savingCredential, setSavingCredential] = useState(false);

  const [modelProviderId, setModelProviderId] = useState('');
  const [modelId, setModelId] = useState('');
  const [modelDisplayName, setModelDisplayName] = useState('');
  const [contextWindow, setContextWindow] = useState('');
  const [modelFormError, setModelFormError] = useState('');
  const [creatingModel, setCreatingModel] = useState(false);

  const [busyKey, setBusyKey] = useState('');
  const [confirmDeleteProvider, setConfirmDeleteProvider] = useState('');
  const [confirmDeleteCredential, setConfirmDeleteCredential] = useState('');

  const load = useCallback(() => {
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
  }, [backend]);

  useEffect(() => load(), [load]);

  const refresh = () => load();

  const handleCreateProvider = () => {
    setProviderFormError('');
    setNotice('');
    setActionError('');
    const providerId = newProviderId.trim();
    const displayName = newProviderName.trim();
    const baseUrl = newProviderBaseUrl.trim();
    if (!providerId || !displayName || !baseUrl) {
      setProviderFormError('Provider ID, display name and base URL are required.');
      return;
    }
    if (!/^https?:\/\/.+/.test(baseUrl)) {
      setProviderFormError('Base URL must start with http:// or https://.');
      return;
    }
    setCreatingProvider(true);
    backend
      .createAIProvider({ providerId, displayName, baseUrl })
      .then(() => {
        setNewProviderId('');
        setNewProviderName('');
        setNewProviderBaseUrl('');
        setCredentialProviderId(providerId);
        setModelProviderId(providerId);
        setNotice(`Provider ${providerId} created. Set its credential and model below.`);
        load();
      })
      .catch((reason: unknown) => setProviderFormError(errorMessage(reason)))
      .finally(() => setCreatingProvider(false));
  };

  const handleSetCredential = () => {
    setCredentialFormError('');
    setNotice('');
    setActionError('');
    const providerId = credentialProviderId.trim();
    if (!providerId || !apiKey) {
      setCredentialFormError('Provider ID and API key are required.');
      return;
    }
    setSavingCredential(true);
    backend
      .setAICredential({ providerId, apiKey })
      .then(() => {
        setApiKey('');
        setNotice(`Credential saved for ${providerId}.`);
        load();
      })
      .catch((reason: unknown) => setCredentialFormError(errorMessage(reason)))
      .finally(() => setSavingCredential(false));
  };

  const handleCreateModel = () => {
    setModelFormError('');
    setNotice('');
    setActionError('');
    const providerId = modelProviderId.trim();
    const id = modelId.trim();
    const displayName = modelDisplayName.trim();
    if (!providerId || !id || !displayName) {
      setModelFormError('Provider ID, model ID and display name are required.');
      return;
    }
    const rawWindow = contextWindow.trim();
    let windowValue: number | undefined;
    if (rawWindow.length > 0) {
      const parsedWindow = parseContextWindow(rawWindow);
      if (parsedWindow <= 0) {
        setModelFormError('Context window must be a positive whole number, or leave blank.');
        return;
      }
      windowValue = parsedWindow;
    }
    setCreatingModel(true);
    backend
      .createAIModel({ providerId, modelId: id, displayName, contextWindow: windowValue, enabled: true })
      .then(() => {
        setModelId('');
        setModelDisplayName('');
        setContextWindow('');
        setNotice(`Model ${id} created for ${providerId}.`);
        load();
      })
      .catch((reason: unknown) => setModelFormError(errorMessage(reason)))
      .finally(() => setCreatingModel(false));
  };

  const handleDeleteProvider = (provider: AIProviderProjection) => {
    if (confirmDeleteProvider !== provider.id) {
      setConfirmDeleteProvider(provider.id);
      setConfirmDeleteCredential('');
      return;
    }
    setConfirmDeleteProvider('');
    setBusyKey(`delete-provider-${provider.id}`);
    setActionError('');
    backend
      .deleteAIProvider(provider.id)
      .then(() => {
        setNotice(`Provider ${provider.id} deleted.`);
        load();
      })
      .catch((reason: unknown) => setActionError(errorMessage(reason)))
      .finally(() => setBusyKey(''));
  };

  const handleDeleteCredential = (provider: AIProviderProjection) => {
    if (confirmDeleteCredential !== provider.id) {
      setConfirmDeleteCredential(provider.id);
      setConfirmDeleteProvider('');
      return;
    }
    setConfirmDeleteCredential('');
    setBusyKey(`delete-credential-${provider.id}`);
    setActionError('');
    backend
      .deleteAICredential(provider.id)
      .then(() => {
        setNotice(`Credential removed for ${provider.id}.`);
        load();
      })
      .catch((reason: unknown) => setActionError(errorMessage(reason)))
      .finally(() => setBusyKey(''));
  };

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
          <view style={fdStyles.retryButton} bindtap={refresh}>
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
        <text style={fdStyles.cardTitle}>Create provider</text>
        <Input style={fdStyles.searchInput} placeholder="Provider ID, e.g. acme-openai" value={newProviderId} onInput={(v: string) => setNewProviderId(v)} />
        <Input style={fdStyles.searchInput} placeholder="Display name" value={newProviderName} onInput={(v: string) => setNewProviderName(v)} />
        <Input style={fdStyles.searchInput} placeholder="Base URL, e.g. https://api.example.com/v1" value={newProviderBaseUrl} onInput={(v: string) => setNewProviderBaseUrl(v)} />
        {providerFormError ? <text style={fdStyles.statusTextDanger}>{providerFormError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button style={creatingProvider ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={creatingProvider ? undefined : handleCreateProvider}>
            <text style={fdStyles.primaryButtonText}>{creatingProvider ? 'Creating…' : 'Create provider'}</text>
          </Button>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Set credential</text>
        <Input style={fdStyles.searchInput} placeholder="Provider ID" value={credentialProviderId} onInput={(v: string) => setCredentialProviderId(v)} />
        <Input style={fdStyles.searchInput} placeholder="API key" value={apiKey} onInput={(v: string) => setApiKey(v)} />
        {credentialFormError ? <text style={fdStyles.statusTextDanger}>{credentialFormError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button style={savingCredential ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={savingCredential ? undefined : handleSetCredential}>
            <text style={fdStyles.primaryButtonText}>{savingCredential ? 'Saving…' : 'Save credential'}</text>
          </Button>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Create model</text>
        <Input style={fdStyles.searchInput} placeholder="Provider ID" value={modelProviderId} onInput={(v: string) => setModelProviderId(v)} />
        <Input style={fdStyles.searchInput} placeholder="Model ID, e.g. gpt-4o" value={modelId} onInput={(v: string) => setModelId(v)} />
        <Input style={fdStyles.searchInput} placeholder="Display name" value={modelDisplayName} onInput={(v: string) => setModelDisplayName(v)} />
        <Input style={fdStyles.searchInput} placeholder="Context window (optional, e.g. 128000)" value={contextWindow} onInput={(v: string) => setContextWindow(v)} />
        {modelFormError ? <text style={fdStyles.statusTextDanger}>{modelFormError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button style={creatingModel ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={creatingModel ? undefined : handleCreateModel}>
            <text style={fdStyles.primaryButtonText}>{creatingModel ? 'Creating…' : 'Create model'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}
      {actionError ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusTextDanger}>{actionError}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Provider catalog</text>
        {providers.length === 0 ? (
          <text style={fdStyles.emptyText}>No AI providers configured for this station.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {providers.map((provider) => {
              const tone = credentialTone(provider.credentialStatus);
              const deletingProvider = busyKey === `delete-provider-${provider.id}`;
              const deletingCredential = busyKey === `delete-credential-${provider.id}`;
              return (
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
                      tone === 'ok'
                        ? fdStyles.statusText
                        : tone === 'missing'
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
                  <view style={fdStyles.searchActions}>
                    <Button
                      style={fdStyles.secondaryButton}
                      onClick={() => {
                        setCredentialProviderId(provider.id);
                        setCredentialFormError('');
                      }}
                    >
                      <text style={fdStyles.secondaryButtonText}>Set credential</text>
                    </Button>
                    <Button
                      style={fdStyles.secondaryButton}
                      onClick={() => {
                        setModelProviderId(provider.id);
                        setModelFormError('');
                      }}
                    >
                      <text style={fdStyles.secondaryButtonText}>Add model</text>
                    </Button>
                    {tone === 'ok' ? (
                      <Button
                        style={confirmDeleteCredential === provider.id ? fdStyles.primaryButton : fdStyles.secondaryButton}
                        onClick={deletingCredential ? undefined : () => handleDeleteCredential(provider)}
                      >
                        <text style={fdStyles.secondaryButtonText}>
                          {deletingCredential ? 'Removing…' : confirmDeleteCredential === provider.id ? 'Confirm remove' : 'Remove credential'}
                        </text>
                      </Button>
                    ) : null}
                    {!provider.builtin ? (
                      <Button
                        style={confirmDeleteProvider === provider.id ? fdStyles.primaryButton : fdStyles.secondaryButton}
                        onClick={deletingProvider ? undefined : () => handleDeleteProvider(provider)}
                      >
                        <text style={fdStyles.secondaryButtonText}>
                          {deletingProvider ? 'Deleting…' : confirmDeleteProvider === provider.id ? 'Confirm delete' : 'Delete provider'}
                        </text>
                      </Button>
                    ) : null}
                  </view>
                </view>
              );
            })}
          </view>
        )}
      </view>
    </view>
  );
}
