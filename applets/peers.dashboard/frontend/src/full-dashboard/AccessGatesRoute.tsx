/**
 * Access Gates route for the ReactLynx Dashboard.
 *
 * Loads the singleton access policy and invite codes from the gateway and
 * provides real save / create / revoke commands. List fields are edited as
 * comma-or-newline separated text and projected into arrays on save.
 */

import { useCallback, useEffect, useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  projectAccessPolicy,
  projectInviteCodes,
  splitListField,
  type AccessPolicyProjection,
  type DashboardBackend,
  type InviteCodeProjection,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

const MODES = ['open', 'invite_only', 'fixed_users', 'closed'] as const;

type Phase = 'loading' | 'ready' | 'error';

function Toggle({ label, value, onToggle }: { label: string; value: boolean; onToggle: () => void }) {
  return (
    <view style={fdStyles.metaRow} bindtap={onToggle}>
      <text style={fdStyles.metaLabel}>{label}</text>
      <text style={value ? fdStyles.statusText : fdStyles.statusTextWarn}>{value ? 'ON' : 'OFF'}</text>
    </view>
  );
}

export function AccessGatesRoute({ backend }: { backend: DashboardBackend }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [policy, setPolicy] = useState<AccessPolicyProjection | null>(null);
  const [codes, setCodes] = useState<InviteCodeProjection[]>([]);

  const [mode, setMode] = useState('open');
  const [emailsText, setEmailsText] = useState('');
  const [usernamesText, setUsernamesText] = useState('');
  const [ptidsText, setPtidsText] = useState('');
  const [selfInvite, setSelfInvite] = useState(false);
  const [deviceApproval, setDeviceApproval] = useState(false);
  const [maxDevices, setMaxDevices] = useState('0');
  const [saving, setSaving] = useState(false);

  const [note, setNote] = useState('');
  const [maxUses, setMaxUses] = useState('0');
  const [creating, setCreating] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    let cancelled = false;
    setPhase('loading');
    setError('');
    Promise.all([backend.getAccessPolicy(), backend.listInviteCodes(true)])
      .then(([policyRaw, codesRaw]) => {
        if (cancelled) return;
        const projected = projectAccessPolicy(policyRaw);
        setPolicy(projected);
        setMode(projected.mode);
        setEmailsText(projected.allowedEmails.join(', '));
        setUsernamesText(projected.allowedUsernames.join(', '));
        setPtidsText(projected.allowedActorPtids.join(', '));
        setSelfInvite(projected.selfServiceInvite);
        setDeviceApproval(projected.deviceApprovalEnabled);
        setMaxDevices(String(projected.deviceApprovalMaxDevices));
        setCodes(projectInviteCodes(codesRaw));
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

  const handleSavePolicy = () => {
    setSaving(true);
    setNotice('');
    backend
      .updateAccessPolicy({
        mode,
        allowedEmails: splitListField(emailsText),
        allowedUsernames: splitListField(usernamesText),
        allowedActorPtids: splitListField(ptidsText),
        selfServiceInvite: selfInvite,
        deviceApprovalEnabled: deviceApproval,
        deviceApprovalMaxDevices: Math.max(0, parseInt(maxDevices, 10) || 0),
      })
      .then((raw) => {
        setPolicy(projectAccessPolicy(raw));
        setNotice('Access policy saved.');
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setSaving(false));
  };

  const handleCreateCode = () => {
    setCreating(true);
    setNotice('');
    backend
      .createInviteCode({ note: note.trim() || undefined, maxUses: Math.max(0, parseInt(maxUses, 10) || 0) })
      .then(() => {
        setNote('');
        setMaxUses('0');
        setNotice('Invite code created.');
        return backend.listInviteCodes(true);
      })
      .then((raw) => setCodes(projectInviteCodes(raw)))
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setCreating(false));
  };

  const handleRevoke = (id: string) => {
    if (confirmRevoke !== id) {
      setConfirmRevoke(id);
      return;
    }
    setBusyId(id);
    setConfirmRevoke('');
    backend
      .revokeInviteCode(id)
      .then(() => backend.listInviteCodes(true))
      .then((raw) => setCodes(projectInviteCodes(raw)))
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setBusyId(''));
  };

  if (phase === 'loading') {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.card}>
          <text style={fdStyles.cardHint}>Loading access gates…</text>
        </view>
      </view>
    );
  }

  if (phase === 'error' || policy === null) {
    return (
      <view style={fdStyles.content}>
        <view style={fdStyles.errorCard}>
          <text style={fdStyles.errorTitle}>Access gates unavailable</text>
          <text style={fdStyles.errorBody}>{error || 'The access gate service is unavailable.'}</text>
          <view style={fdStyles.retryButton} bindtap={load}>
            <text style={fdStyles.retryText}>Retry</text>
          </view>
        </view>
      </view>
    );
  }

  return (
    <view style={fdStyles.content}>
      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Access mode</text>
        <view style={fdStyles.navRow}>
          {MODES.map((option) => (
            <view
              key={option}
              style={mode === option ? fdStyles.chipActive : fdStyles.chip}
              bindtap={() => setMode(option)}
            >
              <text style={mode === option ? fdStyles.chipTextActive : fdStyles.chipText}>{option}</text>
            </view>
          ))}
        </view>

        <text style={fdStyles.cardTitle}>Allowed lists</text>
        <Input style={fdStyles.searchInput} placeholder="Allowed emails (comma separated)" value={emailsText} onInput={(v: string) => setEmailsText(v)} />
        <Input style={fdStyles.searchInput} placeholder="Allowed usernames" value={usernamesText} onInput={(v: string) => setUsernamesText(v)} />
        <Input style={fdStyles.searchInput} placeholder="Allowed Actor PTIDs" value={ptidsText} onInput={(v: string) => setPtidsText(v)} />

        <Toggle label="Self-service invite" value={selfInvite} onToggle={() => setSelfInvite((v) => !v)} />
        <Toggle label="Device approval" value={deviceApproval} onToggle={() => setDeviceApproval((v) => !v)} />
        <Input style={fdStyles.searchInput} placeholder="Max devices per actor (0 = unlimited)" value={maxDevices} onInput={(v: string) => setMaxDevices(v)} />

        <view style={fdStyles.searchActions}>
          <Button style={saving ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={saving ? undefined : handleSavePolicy}>
            <text style={fdStyles.primaryButtonText}>{saving ? 'Saving…' : 'Save policy'}</text>
          </Button>
        </view>
      </view>

      <view style={fdStyles.card}>
        <text style={fdStyles.cardTitle}>Invite codes</text>
        <Input style={fdStyles.searchInput} placeholder="Note" value={note} onInput={(v: string) => setNote(v)} />
        <Input style={fdStyles.searchInput} placeholder="Max uses (0 = unlimited)" value={maxUses} onInput={(v: string) => setMaxUses(v)} />
        <view style={fdStyles.searchActions}>
          <Button style={creating ? fdStyles.primaryButtonDisabled : fdStyles.primaryButton} onClick={creating ? undefined : handleCreateCode}>
            <text style={fdStyles.primaryButtonText}>{creating ? 'Creating…' : 'Create code'}</text>
          </Button>
        </view>

        {codes.length === 0 ? (
          <text style={fdStyles.emptyText}>No invite codes.</text>
        ) : (
          <view style={fdStyles.listStack}>
            {codes.map((code) => (
              <view key={code.id || code.code} style={fdStyles.listRow}>
                <view style={fdStyles.rowTop}>
                  <text style={fdStyles.rowTitle}>{code.code || code.id}</text>
                  <text style={code.revoked ? fdStyles.statusTextDanger : fdStyles.statusText}>{code.revoked ? 'revoked' : 'active'}</text>
                </view>
                <text style={fdStyles.rowMeta}>
                  {[code.note, `${code.usedCount}/${code.maxUses || '∞'} uses`].filter(Boolean).join(' · ')}
                </text>
                {!code.revoked ? (
                  <view style={fdStyles.searchActions}>
                    <Button
                      style={fdStyles.secondaryButton}
                      onClick={busyId === code.id ? undefined : () => handleRevoke(code.id)}
                    >
                      <text style={fdStyles.secondaryButtonText}>
                        {confirmRevoke === code.id ? 'Confirm revoke' : 'Revoke'}
                      </text>
                    </Button>
                  </view>
                ) : null}
              </view>
            ))}
          </view>
        )}
      </view>

      {notice ? (
        <view style={fdStyles.card}>
          <text style={fdStyles.statusText}>{notice}</text>
        </view>
      ) : null}
    </view>
  );
}
