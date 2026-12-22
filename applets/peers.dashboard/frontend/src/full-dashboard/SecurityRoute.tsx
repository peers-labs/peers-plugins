/**
 * Security route for the ReactLynx Dashboard.
 *
 * Wires dashboard administrator management through the gateway: list, create,
 * enable/disable and two-step delete. The legacy page also hosted change
 * password / sessions / audit tabs; sessions and audit have dedicated routes,
 * while self-service password change stays on the host account surface because
 * the applet holds a delegated gateway token rather than the admin JWT.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectAdmins,
  type AdminProjection,
  type DashboardBackend,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type SecurityPhase = 'loading' | 'ready' | 'error';

export function SecurityRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<SecurityPhase>('loading');
  const [admins, setAdmins] = useState<AdminProjection[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  const [busyId, setBusyId] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    backend
      .listAdmins()
      .then((raw) => {
        if (cancelled) return;
        setAdmins(projectAdmins(raw));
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

  const handleCreate = () => {
    setFormError('');
    setNotice('');
    if (!username.trim() || !password) {
      setFormError('Username and password are required.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    backend
      .createAdmin({ username: username.trim(), password, displayName: displayName.trim() || undefined })
      .then(() => {
        setUsername('');
        setDisplayName('');
        setPassword('');
        setNotice('Administrator created.');
        load();
      })
      .catch((reason: unknown) => setFormError(errorMessage(reason)))
      .finally(() => setCreating(false));
  };

  const handleToggle = (admin: AdminProjection) => {
    setBusyId(admin.id);
    setNotice('');
    backend
      .setAdminEnabled(admin.id, admin.disabled)
      .then(() => load())
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyId(0));
  };

  const handleDelete = (admin: AdminProjection) => {
    if (confirmDeleteId !== admin.id) {
      setConfirmDeleteId(admin.id);
      return;
    }
    setBusyId(admin.id);
    setConfirmDeleteId(0);
    backend
      .deleteAdmin(admin.id)
      .then(() => {
        setNotice(`Deleted ${admin.username}.`);
        load();
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyId(0));
  };

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading administrators…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Administrators unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The security service is unavailable.'}</text>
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
        <text style={fdStyles.cardTitle}>Add administrator</text>
        <Input style={fdStyles.searchInput} placeholder="Username" value={username} onInput={(v: string) => setUsername(v)} />
        <Input style={fdStyles.searchInput} placeholder="Display name (optional)" value={displayName} onInput={(v: string) => setDisplayName(v)} />
        <Input style={fdStyles.searchInput} placeholder="Password (min 8 characters)" value={password} onInput={(v: string) => setPassword(v)} />
        {formError ? <text style={fdStyles.statusTextDanger}>{formError}</text> : null}
        <view style={fdStyles.searchActions}>
          <Button style={creating ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={creating ? undefined : handleCreate}>
            <text style={fdStyles.primaryButtonText}>{creating ? 'Creating…' : 'Create admin'}</text>
          </Button>
        </view>
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Administrators</text>
        <text style={fdStyles.cardHint}>{admins.length} account(s)</text>
        {admins.length === 0 ? (
          <text style={fdStyles.emptyText}>No administrators.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {admins.map((admin) => (
              <view key={admin.id} style={fdStyles.actorCard}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{admin.displayName || admin.username}</text>
                  <text style={admin.disabled ? fdStyles.statusTextDanger : fdStyles.statusText}>
                    {admin.disabled ? 'disabled' : 'active'}
                  </text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[admin.username, admin.role, admin.isSuperUser ? 'superuser' : ''].filter(Boolean).join(' · ')}
                </text>
                {admin.lastLoginAt ? <text style={fdStyles.rowMeta}>Last login: {admin.lastLoginAt}</text> : null}
                <view style={fdStyles.searchActions}>
                  <Button
                    style={fdStyles.secondaryButton}
                    onClick={busyId === admin.id ? undefined : () => handleToggle(admin)}
                  >
                    <text style={fdStyles.secondaryButtonText}>{admin.disabled ? 'Enable' : 'Disable'}</text>
                  </Button>
                  <Button
                    style={confirmDeleteId === admin.id ? fdStyles.primaryButton : fdStyles.secondaryButton}
                    onClick={busyId === admin.id ? undefined : () => handleDelete(admin)}
                  >
                    <text style={fdStyles.secondaryButtonText}>
                      {confirmDeleteId === admin.id ? 'Confirm delete' : 'Delete'}
                    </text>
                  </Button>
                </view>
              </view>
            ))}
          </view>
        )}
      </view>
    </view>
  );
}
