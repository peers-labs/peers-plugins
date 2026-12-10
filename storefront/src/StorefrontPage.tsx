import { useEffect, useState } from '@lynx-js/react';
import { sdk } from '@peers-touch/applet-sdk';
import {
  storeGateway,
  type StoreEntry,
  type StoreSource,
} from './store';

// Active Peers grammar token (pine accent). The production implementation must
// replace these literals with the shared UI tokens / lynx-ui components.
const TOKEN = {
  accent: '#2f6a50',
  text: '#1f2329',
  secondary: '#646a73',
  tertiary: '#8f959e',
  border: '#e5e6eb',
  surface: '#ffffff',
  muted: '#f5f6f7',
  danger: '#d83931',
};

type LoadState = 'loading' | 'ready' | 'error' | 'empty';

export function StorefrontPage() {
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState('');
  const [sources, setSources] = useState<StoreSource[]>([]);
  const [entries, setEntries] = useState<StoreEntry[]>([]);
  const [sourceUrl, setSourceUrl] = useState('');
  const [busyId, setBusyId] = useState('');

  const refresh = () => {
    setState('loading');
    Promise.all([storeGateway.listSources(), storeGateway.listEntries()])
      .then(([nextSources, nextEntries]) => {
        setSources(nextSources);
        setEntries(nextEntries);
        setState(nextEntries.length === 0 ? 'empty' : 'ready');
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : 'failed to load store');
        setState('error');
      });
  };

  useEffect(() => {
    void sdk.lifecycle.reportReady().catch(() => undefined);
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addSource = () => {
    const url = sourceUrl.trim();
    if (!url) return;
    setBusyId('add-source');
    storeGateway
      .addSource(url)
      .then(() => {
        setSourceUrl('');
        refresh();
      })
      .catch((cause: unknown) => {
        void sdk.ui.showToast({
          title: cause instanceof Error ? cause.message : 'add source failed',
        });
      })
      .finally(() => setBusyId(''));
  };

  const install = (entry: StoreEntry) => {
    setBusyId(entry.id);
    storeGateway
      .install(entry)
      .then(() => {
        setEntries((current) =>
          current.map((item) =>
            item.id === entry.id ? { ...item, installed: true, updateAvailable: false } : item,
          ),
        );
        void sdk.ui.showToast({ title: `Installed ${entry.name}` });
      })
      .catch((cause: unknown) => {
        void sdk.ui.showToast({
          title: cause instanceof Error ? cause.message : 'install failed',
        });
      })
      .finally(() => setBusyId(''));
  };

  return (
    <view style={{ flex: 1, backgroundColor: TOKEN.muted, padding: '16px' }}>
      <text style={{ fontSize: '22px', fontWeight: '700', color: TOKEN.text }}>
        Plugin Store
      </text>

      <view
        style={{
          marginTop: '12px',
          flexDirection: 'row',
          gap: '8px',
          backgroundColor: TOKEN.surface,
          borderRadius: '12px',
          padding: '8px',
          borderWidth: '1px',
          borderColor: TOKEN.border,
        }}
      >
        <input
          style={{ flex: 1, fontSize: '14px', color: TOKEN.text, paddingLeft: '8px' }}
          placeholder="https://github.com/owner/peers-plugins"
          bindinput={(event: { detail: { value: string } }) => setSourceUrl(event.detail.value)}
        />
        <view
          bindtap={addSource}
          style={{
            paddingLeft: '14px',
            paddingRight: '14px',
            paddingTop: '8px',
            paddingBottom: '8px',
            borderRadius: '8px',
            backgroundColor: TOKEN.accent,
            opacity: busyId === 'add-source' ? 0.6 : 1,
          }}
        >
          <text style={{ color: '#ffffff', fontSize: '13px', fontWeight: '600' }}>Add source</text>
        </view>
      </view>

      {sources.length > 0 ? (
        <text style={{ marginTop: '12px', fontSize: '12px', color: TOKEN.tertiary }}>
          {sources.length} source{sources.length === 1 ? '' : 's'}
        </text>
      ) : null}

      {state === 'loading' ? (
        <view style={{ padding: '32px', alignItems: 'center' }}>
          <text style={{ color: TOKEN.secondary, fontSize: '14px' }}>Loading catalog…</text>
        </view>
      ) : null}

      {state === 'error' ? (
        <view
          style={{
            marginTop: '16px',
            padding: '16px',
            borderRadius: '12px',
            backgroundColor: '#fef1f0',
            borderWidth: '1px',
            borderColor: '#fdd6d3',
          }}
        >
          <text style={{ color: TOKEN.danger, fontSize: '14px' }}>{error}</text>
          <view bindtap={refresh} style={{ marginTop: '10px' }}>
            <text style={{ color: TOKEN.accent, fontSize: '13px', fontWeight: '600' }}>Retry</text>
          </view>
        </view>
      ) : null}

      {state === 'empty' ? (
        <view style={{ padding: '40px 24px', alignItems: 'center' }}>
          <text style={{ fontSize: '15px', fontWeight: '600', color: TOKEN.text }}>No plugins yet</text>
          <text style={{ marginTop: '6px', fontSize: '13px', color: TOKEN.secondary, textAlign: 'center' }}>
            Add a Git plugin repository URL above to browse its apps and agent plugins.
          </text>
        </view>
      ) : null}

      {state === 'ready'
        ? entries.map((entry) => (
            <view
              key={entry.id}
              style={{
                marginTop: '12px',
                padding: '16px',
                borderRadius: '14px',
                backgroundColor: TOKEN.surface,
                borderWidth: '1px',
                borderColor: TOKEN.border,
              }}
            >
              <view style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <text style={{ fontSize: '16px', fontWeight: '700', color: TOKEN.text }}>{entry.name}</text>
                <text style={{ fontSize: '12px', color: TOKEN.tertiary }}>v{entry.version}</text>
              </view>
              <text style={{ marginTop: '6px', fontSize: '13px', color: TOKEN.secondary }}>
                {entry.description}
              </text>
              <text style={{ marginTop: '8px', fontSize: '11px', color: TOKEN.tertiary }}>
                {entry.type} · {entry.id}
              </text>
              <view style={{ marginTop: '12px', flexDirection: 'row', justifyContent: 'flex-end' }}>
                <view
                  bindtap={() => install(entry)}
                  style={{
                    paddingLeft: '16px',
                    paddingRight: '16px',
                    paddingTop: '8px',
                    paddingBottom: '8px',
                    borderRadius: '8px',
                    backgroundColor: entry.installed && !entry.updateAvailable ? TOKEN.muted : TOKEN.accent,
                    opacity: busyId === entry.id ? 0.6 : 1,
                  }}
                >
                  <text
                    style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: entry.installed && !entry.updateAvailable ? TOKEN.secondary : '#ffffff',
                    }}
                  >
                    {busyId === entry.id
                      ? 'Working…'
                      : entry.updateAvailable
                        ? 'Update'
                        : entry.installed
                          ? 'Installed'
                          : 'Install'}
                  </text>
                </view>
              </view>
            </view>
          ))
        : null}
    </view>
  );
}
