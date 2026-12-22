import { sdk } from '@peers-touch/applet-sdk';

// Cross-type store contract. These method names are the Host-side privileged
// capability surface (store.*) implemented by the Desktop/Mobile plugin-source
// gateway. The storefront is a first-party package granted these permissions.
//
// PluginType mirrors the authoritative Rust `install::records::PluginType`
// enum (serde lowercase). Keep the two in parity; the Host is the source of
// truth and may return every variant below.
export type PluginType =
  | 'applet'
  | 'storefront'
  | 'agent'
  | 'skill'
  | 'mcp'
  | 'provider';

export interface StoreSource {
  id: string;
  name?: string;
  kind: 'git-tap' | 'station-store' | 'local-dir' | string;
  url: string;
  branch?: string;
  trusted?: boolean;
}

export interface StoreEntry {
  id: string;
  type: PluginType;
  name: string;
  description?: string;
  version: string;
  sourceId: string;
  revision?: string;
  installed: boolean;
  updateAvailable?: boolean;
  permissions?: string[];
}

export interface InstallResult {
  id: string;
  revision?: string;
  status: 'installed';
}

export const storeGateway = {
  listSources(): Promise<StoreSource[]> {
    return sdk.invoke<StoreSource[]>('store.listSources', {});
  },
  listEntries(sourceId?: string): Promise<StoreEntry[]> {
    return sdk.invoke<StoreEntry[]>('store.listEntries', sourceId ? { sourceId } : {});
  },
  addSource(url: string, name?: string): Promise<StoreSource> {
    // Do not pin a branch here: the Host resolves the tap's default HEAD (or a
    // caller-supplied ref via the management surface). Hardcoding a release
    // branch for every URL made third-party taps fail checkout.
    return sdk.invoke<StoreSource>('store.addSource', { url, name });
  },
  removeSource(sourceId: string): Promise<void> {
    return sdk.invoke<void>('store.removeSource', { sourceId });
  },
  install(entry: StoreEntry): Promise<InstallResult> {
    return sdk.invoke<InstallResult>('store.install', {
      id: entry.id,
      sourceId: entry.sourceId,
      revision: entry.revision,
    });
  },
  uninstall(id: string): Promise<void> {
    return sdk.invoke<void>('store.uninstall', { id });
  },
  open(appletId: string): Promise<void> {
    return sdk.navigation.openApplet({ appletId });
  },
};

/** Canonical Chinese label for each plugin kind, matching the prototype. */
export function typeLabel(type: string): string {
  switch (type) {
    case 'applet':
    case 'storefront':
      return '应用';
    case 'agent':
      return 'Agent';
    case 'skill':
      return '技能';
    case 'mcp':
      return 'MCP';
    case 'provider':
      return '模型提供方';
    default:
      return type || '扩展';
  }
}

/** Deterministic brand hue from an id so rows get stable icon colors. */
export function hueFor(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 360;
}

export function initialOf(name: string): string {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}
