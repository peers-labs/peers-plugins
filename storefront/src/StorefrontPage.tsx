import { Fragment, useCallback, useEffect, useMemo, useState } from '@lynx-js/react';
import { sdk } from '@peers-touch/applet-sdk';
import {
  hueFor,
  initialOf,
  storeGateway,
  typeLabel,
  type StoreEntry,
  type StoreSource,
  type PluginType,
} from './store';
import './storefront.css';

type LoadState = 'loading' | 'ready' | 'error';
type KindFilter = 'all' | PluginType;
type Mode = 'market' | 'installed';

const KIND_TABS: ReadonlyArray<{ id: KindFilter; label: string }> = [
  { id: 'applet', label: '应用' },
  { id: 'agent', label: 'Agent' },
  { id: 'skill', label: '技能' },
  { id: 'mcp', label: 'MCP' },
  { id: 'provider', label: '提供方' },
];

// Stable brand palette (avoids hsl() support uncertainty on the Lynx runtime).
const ICON_PALETTE = [
  '#2f6a50',
  '#2563eb',
  '#7c3aed',
  '#b45309',
  '#be3a34',
  '#0e7490',
  '#4d7c0f',
  '#9d174d',
];

function iconColor(id: string): string {
  return ICON_PALETTE[hueFor(id) % ICON_PALETTE.length];
}

function showToast(message: string): void {
  void sdk.ui.showToast({ message }).catch(() => undefined);
}

export function StorefrontPage() {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [sources, setSources] = useState<StoreSource[]>([]);
  const [entries, setEntries] = useState<StoreEntry[]>([]);
  const [activeSourceId, setActiveSourceId] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('applet');
  const [mode, setMode] = useState<Mode>('market');
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addUrl, setAddUrl] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoadState('loading');
    setErrorMsg('');
    try {
      const [nextSources, nextEntries] = await Promise.all([
        storeGateway.listSources(),
        storeGateway.listEntries(),
      ]);
      setSources(Array.isArray(nextSources) ? nextSources : []);
      setEntries(Array.isArray(nextEntries) ? nextEntries : []);
      setActiveSourceId((current) => {
        if (current && nextSources.some((s) => s.id === current)) return current;
        return nextSources[0]?.id ?? '';
      });
      setLoadState('ready');
    } catch (cause) {
      setErrorMsg(cause instanceof Error ? cause.message : '无法加载插件市场');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void sdk.lifecycle.reportReady().catch(() => undefined);
    void refresh();
  }, [refresh]);

  const activeSource = sources.find((s) => s.id === activeSourceId);

  const installedCount = useMemo(
    () => entries.filter((e) => e.installed).length,
    [entries],
  );

  const matchesKind = useCallback(
    (entry: StoreEntry) => {
      if (kind === 'all') return true;
      // The storefront itself is the market-capable app and belongs to 应用.
      if (kind === 'applet') return entry.type === 'applet' || entry.type === 'storefront';
      return entry.type === kind;
    },
    [kind],
  );

  const visibleEntries = useMemo(() => {
    const term = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (mode === 'installed' && !entry.installed) return false;
      if (mode === 'market' && activeSourceId && entry.sourceId !== activeSourceId) {
        return false;
      }
      if (!matchesKind(entry)) return false;
      if (!term) return true;
      return [entry.name, entry.id, entry.description ?? '', entry.type]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [entries, mode, activeSourceId, matchesKind, query]);

  const detail = detailId ? entries.find((e) => e.id === detailId) ?? null : null;

  const patchEntry = (id: string, patch: Partial<StoreEntry>) => {
    setEntries((current) => current.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const handleInstall = async (entry: StoreEntry) => {
    if (busyId) return;
    setBusyId(entry.id);
    try {
      await storeGateway.install(entry);
      patchEntry(entry.id, { installed: true, updateAvailable: false });
      showToast(`已安装 ${entry.name}`);
      void refresh();
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : '安装失败');
    } finally {
      setBusyId(null);
    }
  };

  const handleUninstall = async (entry: StoreEntry) => {
    if (busyId) return;
    setBusyId(entry.id);
    try {
      await storeGateway.uninstall(entry.id);
      patchEntry(entry.id, { installed: false });
      showToast(`已卸载 ${entry.name}`);
      void refresh();
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : '卸载失败');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpen = async (entry: StoreEntry) => {
    try {
      await storeGateway.open(entry.id);
    } catch {
      showToast('无法打开，请从左侧应用入口启动');
    }
  };

  const submitAddSource = async () => {
    const url = addUrl.trim();
    if (!url || adding) return;
    if (!/^(https?:\/\/|\/|\.\/|~\/)/.test(url)) {
      setAddError('请输入合法的 http(s) 地址或本地路径');
      return;
    }
    setAddError('');
    setAdding(true);
    try {
      const source = await storeGateway.addSource(url);
      setAddOpen(false);
      setAddUrl('');
      await refresh();
      if (source?.id) setActiveSourceId(source.id);
      showToast('插件源已添加');
    } catch (cause) {
      setAddError(cause instanceof Error ? cause.message : '添加源失败');
    } finally {
      setAdding(false);
    }
  };

  const openAddDialog = () => {
    setMenuOpen(false);
    setAddError('');
    setAddUrl('');
    setAddOpen(true);
  };

  const renderAction = (entry: StoreEntry, inDetail = false) => {
    const busy = busyId === entry.id;
    if (busy) {
      return (
        <view className="sf-btn sf-btn-primary is-busy">
          <text className="sf-btn-text">处理中…</text>
        </view>
      );
    }
    if (entry.installed) {
      if (entry.updateAvailable) {
        return (
          <view className="sf-btn sf-btn-primary" bindtap={() => handleInstall(entry)}>
            <text className="sf-btn-text">更新</text>
          </view>
        );
      }
      return (
        <view className="sf-actions">
          <view className="sf-btn sf-btn-ink" bindtap={() => handleOpen(entry)}>
            <text className="sf-btn-text">打开</text>
          </view>
          {(mode === 'installed' || inDetail) && (
            <view className="sf-btn sf-btn-danger" bindtap={() => handleUninstall(entry)}>
              <text className="sf-btn-text">卸载</text>
            </view>
          )}
        </view>
      );
    }
    return (
      <view className="sf-btn sf-btn-primary" bindtap={() => handleInstall(entry)}>
        <text className="sf-btn-text">安装</text>
      </view>
    );
  };

  const renderRow = (entry: StoreEntry) => (
    <view key={entry.id} className="sf-row">
      <view className="sf-icon" style={{ backgroundColor: iconColor(entry.id) }}>
        <text className="sf-icon-text">{initialOf(entry.name)}</text>
      </view>
      <view className="sf-main" bindtap={() => setDetailId(entry.id)}>
        <view className="sf-name-row">
          <text className="sf-name">{entry.name}</text>
          <text className="sf-version">v{entry.version}</text>
          {entry.installed ? <text className="sf-badge">已装</text> : null}
        </view>
        {entry.description ? <text className="sf-desc">{entry.description}</text> : null}
        <text className="sf-meta">
          {typeLabel(entry.type)} · {entry.id}
        </text>
      </view>
      <view className="sf-actions">{renderAction(entry)}</view>
    </view>
  );

  return (
    <view className="sf-page">
      {detail ? (
        <view className="sf-body">
          <view className="sf-btn sf-btn-ghost sf-back" bindtap={() => setDetailId(null)}>
            <text className="sf-btn-text">‹ 返回列表</text>
          </view>
          <view className="sf-detail">
            <view className="sf-detail-head">
              <view className="sf-icon sf-detail-icon" style={{ backgroundColor: iconColor(detail.id) }}>
                <text className="sf-icon-text sf-detail-icon-text">{initialOf(detail.name)}</text>
              </view>
              <view className="sf-main">
                <text className="sf-detail-title">{detail.name}</text>
                <text className="sf-detail-sub">
                  v{detail.version} · {typeLabel(detail.type)} · {detail.id}
                </text>
              </view>
            </view>
            {detail.description ? <text className="sf-detail-desc">{detail.description}</text> : null}
            <view className="sf-detail-meta">
              <view className="sf-meta-chip"><text className="sf-meta-chip-text">来源 {detail.sourceId}</text></view>
              {detail.revision ? (
                <view className="sf-meta-chip"><text className="sf-meta-chip-text">revision {detail.revision.slice(0, 10)}</text></view>
              ) : null}
              {detail.permissions?.slice(0, 4).map((perm) => (
                <view key={perm} className="sf-meta-chip"><text className="sf-meta-chip-text">{perm}</text></view>
              ))}
            </view>
            <view className="sf-detail-actions">{renderAction(detail, true)}</view>
          </view>
        </view>
      ) : (
        <Fragment>
          <view className="sf-bar">
            <view className="sf-seg">
              <view
                className={`sf-seg-item${mode === 'market' ? ' is-active' : ''}`}
                bindtap={() => setMode('market')}
              >
                <text className="sf-seg-text">市场</text>
              </view>
              <view
                className={`sf-seg-item${mode === 'installed' ? ' is-active' : ''}`}
                bindtap={() => setMode('installed')}
              >
                <text className="sf-seg-text">已装 {installedCount}</text>
              </view>
            </view>

            <view className="sf-kinds">
              {KIND_TABS.map((tab) => (
                <view
                  key={tab.id}
                  className={`sf-tab${kind === tab.id ? ' is-active' : ''}`}
                  bindtap={() => setKind(tab.id)}
                >
                  <text className="sf-tab-text">{tab.label}</text>
                </view>
              ))}
            </view>

            <view className="sf-search">
              <text className="sf-search-icon">⌕</text>
              <input
                className="sf-search-input"
                placeholder="搜索插件"
                bindinput={(event: { detail: { value: string } }) => setQuery(event.detail.value)}
              />
            </view>

            <view className="sf-source-wrap">
              <view className="sf-source-btn" bindtap={() => setMenuOpen((open) => !open)}>
                <text className="sf-source-dot" />
                <text className="sf-source-name">{activeSource?.name ?? activeSourceId ?? '插件源'}</text>
                <text className="sf-source-chev">▾</text>
              </view>
              {menuOpen ? (
                <view className="sf-menu">
                  {sources.map((source) => (
                    <view
                      key={source.id}
                      className={`sf-menu-item${source.id === activeSourceId ? ' is-active' : ''}`}
                      bindtap={() => {
                        setActiveSourceId(source.id);
                        setMenuOpen(false);
                      }}
                    >
                      <view className="sf-menu-avatar">
                        <text className="sf-menu-avatar-text">{initialOf(source.name ?? source.id)}</text>
                      </view>
                      <view className="sf-menu-meta">
                        <text className="sf-menu-name">{source.name ?? source.id}</text>
                        <text className="sf-menu-url">{source.url}</text>
                      </view>
                      {source.id === activeSourceId ? <text className="sf-menu-check">✓</text> : null}
                    </view>
                  ))}
                  <view className="sf-menu-add" bindtap={openAddDialog}>
                    <text className="sf-menu-add-icon">+</text>
                    <text className="sf-menu-add-text">新增插件源</text>
                  </view>
                </view>
              ) : null}
            </view>
          </view>

          <view className="sf-body">
            {loadState === 'error' ? (
              <view className="sf-error-card">
                <text className="sf-error-text">{errorMsg}</text>
                <view className="sf-btn sf-btn-ghost" bindtap={() => void refresh()}>
                  <text className="sf-btn-text">重试</text>
                </view>
              </view>
            ) : null}

            <view className="sf-section-head">
              <text className="sf-h1">
                {mode === 'installed' ? '已安装的插件' : '插件市场'}
              </text>
              <text className="sf-count">
                {loadState === 'ready' ? `${visibleEntries.length} 项` : '加载中…'}
              </text>
            </view>

            {loadState === 'loading' ? (
              <view className="sf-state">
                <text className="sf-state-title">正在加载插件…</text>
              </view>
            ) : visibleEntries.length === 0 ? (
              <view className="sf-state">
                <text className="sf-state-title">没有匹配的插件</text>
                <text className="sf-state-text">
                  {mode === 'installed'
                    ? '安装的插件会出现在这里。'
                    : '换个关键词或类型，或新增一个插件源。'}
                </text>
              </view>
            ) : (
              <view className="sf-list">{visibleEntries.map(renderRow)}</view>
            )}
          </view>
        </Fragment>
      )}

      {addOpen ? (
        <view className="sf-mask" bindtap={() => setAddOpen(false)}>
          <view className="sf-modal" catchtap={() => undefined}>
            <text className="sf-modal-title">新增插件源</text>
            <view className="sf-field">
              <text className="sf-field-label">Git 仓库地址或本地路径</text>
              <input
                className="sf-field-input"
                placeholder="https://github.com/owner/plugins"
                bindinput={(event: { detail: { value: string } }) => setAddUrl(event.detail.value)}
              />
            </view>
            {addError ? <text className="sf-modal-error">{addError}</text> : null}
            <view className="sf-modal-actions">
              <view className="sf-btn sf-btn-ghost" bindtap={() => setAddOpen(false)}>
                <text className="sf-btn-text">取消</text>
              </view>
              <view
                className={`sf-btn sf-btn-primary${adding ? ' is-busy' : ''}`}
                bindtap={() => void submitAddSource()}
              >
                <text className="sf-btn-text">{adding ? '添加中…' : '添加源'}</text>
              </view>
            </view>
          </view>
        </view>
      ) : null}
    </view>
  );
}
