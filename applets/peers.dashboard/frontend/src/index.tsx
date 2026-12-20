/**
 * peers.dashboard — privileged Station/plugin management surface (R4).
 *
 * Two pages, per the minimal R4 slice:
 *  - Overview: read-only admin overview cards.
 *  - Plugins: install-policy form plus catalog rows with trust/state/consent
 *    and revoke/uninstall actions.
 *
 * All data and every authorization decision come from the D15 Station admin
 * gateway through the Host bridge (`sdk.network` + the `plugin-gateway`
 * service). The applet holds no long-lived token and makes no local role or
 * trust decision beyond rendering the gateway verdict.
 */

import { root, useEffect, useState } from '@lynx-js/react';
import { sdk } from '@peers-touch/applet-sdk';

import {
  GatewayError,
  installPolicy,
  loadDashboard,
  revokeGrant,
  uninstallPolicy,
} from './dashboard-gateway.ts';
import { overviewCards, type DashboardViewModel, type OverviewSnapshot, type PluginRow } from './dashboard-model.ts';
import { gatewayTransport as transport } from './infrastructure/capability/gatewayTransport.ts';
import { FullDashboardApp } from './full-dashboard/FullDashboardApp.tsx';
import { unavailableDashboardBackend } from './full-dashboard/dashboard-data.ts';

type Tab = 'overview' | 'plugins';
type LoadPhase = 'loading' | 'ready' | 'denied' | 'error';

interface DashboardState {
  phase: LoadPhase;
  viewModel: DashboardViewModel | null;
  overview: OverviewSnapshot | null;
  message: string;
}

const INITIAL_STATE: DashboardState = {
  phase: 'loading',
  viewModel: null,
  overview: null,
  message: '',
};

const styles = {
  page: { padding: '20px', flexDirection: 'column', gap: '14px', backgroundColor: '#f7f8f7', minHeight: '100%' } as const,
  header: { flexDirection: 'column', gap: '4px' } as const,
  title: { fontSize: '22px', fontWeight: '700', color: '#1f2a24' } as const,
  subtitle: { fontSize: '13px', color: '#5c6b63' } as const,
  tabs: { flexDirection: 'row', gap: '8px' } as const,
  tab: { paddingLeft: '14px', paddingRight: '14px', paddingTop: '7px', paddingBottom: '7px', borderRadius: '999px', backgroundColor: '#e7ece9' } as const,
  tabActive: { backgroundColor: '#2f6a50' } as const,
  tabText: { fontSize: '13px', color: '#33413a' } as const,
  tabTextActive: { color: '#ffffff' } as const,
  card: { padding: '16px', borderRadius: '14px', backgroundColor: '#ffffff', borderWidth: '1px', borderColor: '#e3e8e4', flexDirection: 'column', gap: '8px' } as const,
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as const,
  cardLabel: { fontSize: '13px', color: '#5c6b63' } as const,
  cardValue: { fontSize: '24px', fontWeight: '700', color: '#1f2a24' } as const,
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '10px' } as const,
  stat: { width: '150px', padding: '14px', borderRadius: '12px', backgroundColor: '#ffffff', borderWidth: '1px', borderColor: '#e3e8e4', flexDirection: 'column', gap: '6px' } as const,
  row: { padding: '14px', borderRadius: '12px', backgroundColor: '#ffffff', borderWidth: '1px', borderColor: '#e3e8e4', flexDirection: 'column', gap: '8px' } as const,
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as const,
  rowName: { fontSize: '15px', fontWeight: '700', color: '#1f2a24' } as const,
  rowMeta: { fontSize: '12px', color: '#5c6b63' } as const,
  badge: { paddingLeft: '8px', paddingRight: '8px', paddingTop: '3px', paddingBottom: '3px', borderRadius: '999px', backgroundColor: '#eef3f0' } as const,
  badgeText: { fontSize: '11px', color: '#2f6a50' } as const,
  actions: { flexDirection: 'row', gap: '8px' } as const,
  button: { paddingLeft: '12px', paddingRight: '12px', paddingTop: '6px', paddingBottom: '6px', borderRadius: '8px', backgroundColor: '#2f6a50' } as const,
  buttonDanger: { backgroundColor: '#8a3b32' } as const,
  buttonText: { fontSize: '12px', color: '#ffffff' } as const,
  secondaryButton: { paddingLeft: '12px', paddingRight: '12px', paddingTop: '6px', paddingBottom: '6px', borderRadius: '8px', backgroundColor: '#e7ece9' } as const,
  secondaryText: { fontSize: '12px', color: '#33413a' } as const,
  notice: { padding: '16px', borderRadius: '12px', flexDirection: 'column', gap: '6px' } as const,
  noticeDenied: { backgroundColor: '#f7e9e7' } as const,
  noticeError: { backgroundColor: '#f6efe2' } as const,
  noticeTitle: { fontSize: '15px', fontWeight: '700' } as const,
  noticeBody: { fontSize: '13px', color: '#4a5750' } as const,
  refresh: { alignSelf: 'flex-start', paddingLeft: '16px', paddingRight: '16px', paddingTop: '8px', paddingBottom: '8px', borderRadius: '8px', backgroundColor: '#2f6a50' } as const,
  refreshText: { color: '#ffffff', fontSize: '13px' } as const,
  field: { flexDirection: 'column', gap: '4px' } as const,
  fieldLabel: { fontSize: '12px', color: '#5c6b63' } as const,
  input: { height: '38px', borderRadius: '8px', borderWidth: '1px', borderColor: '#d6ddd8', backgroundColor: '#ffffff', paddingLeft: '10px', paddingRight: '10px', fontSize: '13px', color: '#1f2a24' } as const,
  inputDisabled: { opacity: 0.5 } as const,
  formHint: { fontSize: '11px', color: '#7a877f' } as const,
  formError: { fontSize: '12px', color: '#8a3b32' } as const,
  buttonDisabled: { opacity: 0.5 } as const,
  classicShell: { flexDirection: 'column' } as const,
  fullShell: { flex: 1, flexDirection: 'column', backgroundColor: '#f4f6f5' } as const,
  modeBar: {
    flexDirection: 'row',
    gap: '8px',
    paddingLeft: '16px',
    paddingRight: '16px',
    paddingTop: '10px',
    paddingBottom: '10px',
    backgroundColor: '#1f2a24',
  } as const,
  modeTab: {
    paddingLeft: '14px',
    paddingRight: '14px',
    paddingTop: '7px',
    paddingBottom: '7px',
    borderRadius: '999px',
    backgroundColor: 'rgba(255,255,255,0.14)',
  } as const,
  modeTabActive: { backgroundColor: '#ffffff' } as const,
  modeTabText: { fontSize: '12px', color: '#d8e0db' } as const,
  modeTabTextActive: { color: '#1f2a24', fontWeight: '700' } as const,
};

function trustColor(trust: PluginRow['trust']): string {
  switch (trust) {
    case 'L0-official':
      return '#2f6a50';
    case 'L1-verified':
      return '#3d6b8f';
    case 'L2-community':
      return '#8a6d1f';
    default:
      return '#8a3b32';
  }
}

function OverviewPage({ overview }: { overview: OverviewSnapshot }) {
  const cards = overviewCards(overview);
  return (
    <view style={styles.grid}>
      {cards.map((card) => (
        <view key={card.key} style={styles.stat}>
          <text style={styles.cardValue}>{String(card.value)}</text>
          <text style={styles.cardLabel}>{card.label}</text>
        </view>
      ))}
    </view>
  );
}

function PluginRowView({
  plugin,
  busy,
  onRevoke,
  onUninstall,
}: {
  plugin: PluginRow;
  busy: boolean;
  onRevoke: (plugin: PluginRow) => void;
  onUninstall: (plugin: PluginRow) => void;
}) {
  return (
    <view style={styles.row}>
      <view style={styles.rowTop}>
        <text style={styles.rowName}>{plugin.id}</text>
        <view style={styles.badge}>
          <text style={{ ...styles.badgeText, color: trustColor(plugin.trust) }}>{plugin.trust}</text>
        </view>
      </view>
      <text style={styles.rowMeta}>
        v{plugin.version} · {plugin.state}
        {plugin.consentPending > 0 ? ` · ${plugin.consentPending} consent pending` : ''}
      </text>
      {plugin.capabilities && plugin.capabilities.length > 0 ? (
        <text style={styles.rowMeta}>{plugin.capabilities.join(' · ')}</text>
      ) : null}
      <view style={styles.actions}>
        <view
          style={{ ...styles.button, ...(busy ? { opacity: 0.5 } : {}) }}
          bindtap={() => {
            if (!busy) onRevoke(plugin);
          }}
        >
          <text style={styles.buttonText}>Revoke tokens</text>
        </view>
        <view
          style={{ ...styles.button, ...styles.buttonDanger, ...(busy ? { opacity: 0.5 } : {}) }}
          bindtap={() => {
            if (!busy) onUninstall(plugin);
          }}
        >
          <text style={styles.buttonText}>Remove policy</text>
        </view>
      </view>
    </view>
  );
}

interface InstallFormValues {
  pluginId: string;
  pluginVersion: string;
  installationId: string;
}

const EMPTY_INSTALL_FORM: InstallFormValues = {
  pluginId: '',
  pluginVersion: '',
  installationId: '',
};

function InstallFormView({
  busy,
  error,
  onChange,
  onSubmit,
}: {
  busy: boolean;
  error: string;
  onChange: (field: keyof InstallFormValues, value: string) => void;
  onSubmit: () => void;
}) {
  const fields: Array<{ key: keyof InstallFormValues; label: string; placeholder: string }> = [
    { key: 'pluginId', label: 'Plugin ID *', placeholder: 'peers.newtool' },
    { key: 'pluginVersion', label: 'Plugin version *', placeholder: '1.2.3' },
    { key: 'installationId', label: 'Installation ID *', placeholder: 'inst-new' },
  ];
  return (
    <view style={styles.card}>
      <text style={styles.rowName}>Register install policy</text>
      <text style={styles.rowMeta}>
        POST /api/v1/extensibility/plugins/install · requires admin.plugins.install
      </text>
      {fields.map((field) => (
        <view key={field.key} style={styles.field}>
          <text style={styles.fieldLabel}>{field.label}</text>
          <input
            style={{ ...styles.input, ...(busy ? styles.inputDisabled : {}) }}
            placeholder={field.placeholder}
            disabled={busy}
            bindinput={(event: { detail: { value: string } }) =>
              onChange(field.key, event.detail.value)
            }
          />
        </view>
      ))}
      <text style={styles.formHint}>
        Station requires pluginId, pluginVersion and installationId; trust, capabilities and
        rules keep server defaults.
      </text>
      {error ? <text style={styles.formError}>{error}</text> : null}
      <view
        style={{ ...styles.button, alignSelf: 'flex-start', ...(busy ? styles.buttonDisabled : {}) }}
        bindtap={() => {
          if (!busy) onSubmit();
        }}
      >
        <text style={styles.buttonText}>{busy ? 'Installing…' : 'Install plugin'}</text>
      </view>
    </view>
  );
}

function DashboardApplet() {
  const [tab, setTab] = useState<Tab>('overview');
  const [state, setState] = useState<DashboardState>(INITIAL_STATE);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [installForm, setInstallForm] = useState<InstallFormValues>(EMPTY_INSTALL_FORM);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState('');
  // Lynx <input> is uncontrolled in @lynx-js/types 3.9; remount the form to
  // clear the native fields after a successful submission.
  const [installFormNonce, setInstallFormNonce] = useState(0);

  const refresh = () => {
    setState((current) => ({ ...current, phase: 'loading', message: '' }));
    loadDashboard(transport)
      .then((result) => {
        setState({ phase: 'ready', viewModel: result.viewModel, overview: result.overview, message: '' });
      })
      .catch((error: unknown) => {
        if (error instanceof GatewayError && error.kind === 'denied') {
          setState({
            phase: 'denied',
            viewModel: null,
            overview: null,
            message: error.code ? `${error.code}: ${error.message}` : error.message,
          });
        } else {
          const message = error instanceof Error ? error.message : 'gateway unavailable';
          setState({ phase: 'error', viewModel: null, overview: null, message });
        }
      });
  };

  useEffect(() => {
    void sdk.lifecycle.reportReady().catch(() => undefined);
    refresh();
    // Load once on mount; actions call refresh() explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notify = (message: string) => {
    void sdk.ui.showToast({ message }).catch(() => undefined);
  };

  const handleRevoke = (plugin: PluginRow) => {
    if (!plugin.installationId) {
      notify('No installation id to revoke');
      return;
    }
    setBusyId(plugin.id);
    revokeGrant(transport, { installationId: plugin.installationId })
      .then(() => {
        notify('Delegated tokens revoked');
        refresh();
      })
      .catch((error: unknown) => {
        notify(error instanceof Error ? error.message : 'Revoke failed');
      })
      .finally(() => setBusyId(null));
  };

  const handleUninstall = (plugin: PluginRow) => {
    setBusyId(plugin.id);
    uninstallPolicy(transport, {
      pluginId: plugin.id,
      pluginVersion: plugin.version,
      installationId: plugin.installationId,
    })
      .then(() => {
        notify('Policy removed');
        refresh();
      })
      .catch((error: unknown) => {
        notify(error instanceof Error ? error.message : 'Remove failed');
      })
      .finally(() => setBusyId(null));
  };

  const handleInstallChange = (field: keyof InstallFormValues, value: string) => {
    setInstallForm((current) => ({ ...current, [field]: value }));
  };

  const handleInstall = () => {
    const pluginId = installForm.pluginId.trim();
    const pluginVersion = installForm.pluginVersion.trim();
    const installationId = installForm.installationId.trim();
    if (!pluginId) {
      setInstallError('Plugin ID is required');
      return;
    }
    // The Station Install handler rejects an empty pluginVersion or
    // installationId with 400 invalid_policy (buildCatalogEntry); validate at
    // the form boundary so the tap cannot send a request known to be rejected.
    if (!pluginVersion || !installationId) {
      setInstallError('Plugin version and installation ID are required by the Station gateway');
      return;
    }
    if (installing) return;
    setInstalling(true);
    setInstallError('');
    installPolicy(transport, { pluginId, pluginVersion, installationId })
      .then(() => {
        notify('Install policy registered');
        setInstallForm(EMPTY_INSTALL_FORM);
        setInstallError('');
        setInstallFormNonce((nonce) => nonce + 1);
        refresh();
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Install failed';
        setInstallError(message);
        notify(message);
      })
      .finally(() => setInstalling(false));
  };

  return (
    <view style={styles.page}>
      <view style={styles.header}>
        <text style={styles.title}>Peers Dashboard</text>
        <text style={styles.subtitle}>Station overview and plugin administration</text>
      </view>

      <view style={styles.tabs}>
        {(['overview', 'plugins'] as Tab[]).map((candidate) => (
          <view
            key={candidate}
            style={{ ...styles.tab, ...(tab === candidate ? styles.tabActive : {}) }}
            bindtap={() => setTab(candidate)}
          >
            <text style={{ ...styles.tabText, ...(tab === candidate ? styles.tabTextActive : {}) }}>
              {candidate === 'overview' ? 'Overview' : 'Plugins'}
            </text>
          </view>
        ))}
      </view>

      {state.phase === 'loading' ? (
        <view style={styles.card}>
          <text style={styles.cardLabel}>Loading admin data…</text>
        </view>
      ) : null}

      {state.phase === 'denied' ? (
        <view style={{ ...styles.notice, ...styles.noticeDenied }}>
          <text style={{ ...styles.noticeTitle, color: '#8a3b32' }}>Admin access required</text>
          <text style={styles.noticeBody}>
            This surface requires an owner/admin delegated token with admin.* scopes.
            {state.message ? ` (${state.message})` : ''}
          </text>
        </view>
      ) : null}

      {state.phase === 'error' ? (
        <view style={{ ...styles.notice, ...styles.noticeError }}>
          <text style={{ ...styles.noticeTitle, color: '#8a6d1f' }}>Gateway unavailable</text>
          <text style={styles.noticeBody}>{state.message}</text>
          <view style={styles.refresh} bindtap={refresh}>
            <text style={styles.refreshText}>Retry</text>
          </view>
        </view>
      ) : null}

      {state.phase === 'ready' && state.overview && tab === 'overview' ? (
        <OverviewPage overview={state.overview} />
      ) : null}

      {state.phase === 'ready' && state.viewModel && tab === 'plugins' ? (
        <view style={{ flexDirection: 'column', gap: '10px' }}>
          <InstallFormView
            key={installFormNonce}
            busy={installing}
            error={installError}
            onChange={handleInstallChange}
            onSubmit={handleInstall}
          />
          {state.viewModel.consentQueue.length > 0 ? (
            <view style={styles.card}>
              <text style={styles.rowName}>Consent pending</text>
              <text style={styles.rowMeta}>
                {state.viewModel.consentQueue.map((p) => p.id).join(', ')}
              </text>
            </view>
          ) : null}
          {state.viewModel.plugins.length === 0 ? (
            <view style={styles.card}>
              <text style={styles.cardLabel}>No registered plugins.</text>
            </view>
          ) : (
            state.viewModel.plugins.map((plugin) => (
              <PluginRowView
                key={`${plugin.id}@${plugin.version}-${plugin.installationId ?? ''}`}
                plugin={plugin}
                busy={busyId === plugin.id}
                onRevoke={handleRevoke}
                onUninstall={handleUninstall}
              />
            ))
          )}
          <view style={styles.secondaryButton} bindtap={refresh}>
            <text style={styles.secondaryText}>Refresh</text>
          </view>
        </view>
      ) : null}
    </view>
  );
}

type AppMode = 'classic' | 'full';

const MODE_OPTIONS: ReadonlyArray<{ id: AppMode; label: string }> = [
  { id: 'classic', label: 'Classic admin' },
  { id: 'full', label: 'Full Dashboard' },
];

function ModeSwitch({ mode, onChange }: { mode: AppMode; onChange: (mode: AppMode) => void }) {
  return (
    <view style={styles.modeBar}>
      {MODE_OPTIONS.map((option) => {
        const active = mode === option.id;
        return (
          <view
            key={option.id}
            style={{ ...styles.modeTab, ...(active ? styles.modeTabActive : {}) }}
            bindtap={() => onChange(option.id)}
          >
            <text
              style={{ ...styles.modeTabText, ...(active ? styles.modeTabTextActive : {}) }}
            >
              {option.label}
            </text>
          </view>
        );
      })}
    </view>
  );
}

function AppShell() {
  const [mode, setMode] = useState<AppMode>('classic');

  if (mode === 'full') {
    return (
      <view style={styles.fullShell}>
        <ModeSwitch mode={mode} onChange={setMode} />
        <FullDashboardApp backend={unavailableDashboardBackend} />
      </view>
    );
  }

  return (
    <view style={styles.classicShell}>
      <ModeSwitch mode={mode} onChange={setMode} />
      <DashboardApplet />
    </view>
  );
}

root.render(<AppShell />);
