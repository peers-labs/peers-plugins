import { sdk } from '@peers-touch/applet-sdk';

// Cross-type store contract. These method names are the Host-side privileged
// capability surface (store.*) implemented by the Desktop/Mobile plugin-source
// gateway. The storefront is a first-party package granted these permissions.

export type PluginType = 'applet' | 'storefront' | 'agent' | 'skill';

export interface StoreSource {
  id: string;
  kind: 'git-tap' | 'station-store' | 'local-dir';
  url: string;
  branch: string;
  trusted: boolean;
}

export interface StoreEntry {
  id: string;
  type: PluginType;
  name: string;
  description: string;
  version: string;
  sourceId: string;
  revision: string;
  installed: boolean;
  updateAvailable: boolean;
  permissions: string[];
}

export interface InstallResult {
  id: string;
  revision: string;
  status: 'installed';
}

export const storeGateway = {
  listSources(): Promise<StoreSource[]> {
    return sdk.invoke<StoreSource[]>('store.listSources', {});
  },
  listEntries(sourceId?: string): Promise<StoreEntry[]> {
    return sdk.invoke<StoreEntry[]>('store.listEntries', { sourceId });
  },
  addSource(url: string): Promise<StoreSource> {
    return sdk.invoke<StoreSource>('store.addSource', {
      url,
      branch: 'frontend-release',
    });
  },
  install(entry: StoreEntry): Promise<InstallResult> {
    return sdk.invoke<InstallResult>('store.install', {
      id: entry.id,
      sourceId: entry.sourceId,
      revision: entry.revision,
    });
  },
};
