/**
 * Per-actor privileged maintenance actions for the Actors route.
 *
 * Two tiers, matching the Station service:
 * - `repair-verification` clears stale device/session/link/recovery state and
 *   is gated by a single explicit confirm step.
 * - `reset-identity-keys` additionally purges key material and is gated by
 *   echoing `RESET-IDENTITY`; the server re-validates the token.
 *
 * The component owns only local interaction state. Every mutation goes through
 * {@link DashboardBackend.repairActor}; it never calls fetch directly.
 */

import { useState } from '@lynx-js/react';
import { Button, Input } from '@lynx-js/lynx-ui';

import {
  errorMessage,
  isResetConfirmationValid,
  maintenanceRemovedTotal,
  RESET_IDENTITY_CONFIRM_TOKEN,
  type ActorMaintenanceOperation,
  type ActorMaintenanceResult,
  type DashboardBackend,
} from './dashboard-data.ts';
import { fdStyles } from './full-dashboard.styles.ts';

type PanelMode = 'closed' | 'repair' | 'reset';
type RunPhase = 'idle' | 'working' | 'done' | 'error';

interface ActorMaintenanceActionsProps {
  ptid: string;
  backend: DashboardBackend;
  /** Called after a successful mutation so the list counters can refresh. */
  onMutated?: () => void;
}

function MaintenanceResultSummary({ result }: { result: ActorMaintenanceResult }) {
  const c = result.counts;
  const parts: string[] = [];
  if (c.devices) parts.push(`${c.devices} device(s)`);
  if (c.sessions) parts.push(`${c.sessions} session(s)`);
  if (c.linkOffers) parts.push(`${c.linkOffers} link offer(s)`);
  if (c.linkClaims) parts.push(`${c.linkClaims} link claim(s)`);
  if (c.recoveryHeads) parts.push(`${c.recoveryHeads} recovery head(s)`);
  if (c.recoveryRevisions) parts.push(`${c.recoveryRevisions} recovery revision(s)`);
  if (c.identityKeys) parts.push(`${c.identityKeys} identity key record(s)`);
  if (c.signingKeys) parts.push(`${c.signingKeys} signing key(s)`);
  const detail = parts.length > 0 ? parts.join(', ') : 'no rows matched';
  return (
    <view style={fdStyles.maintenanceSuccess}>
      <text style={fdStyles.maintenanceSuccessTitle}>
        {result.identityReset ? 'Key reset completed' : 'Verification data cleared'}
      </text>
      <text style={fdStyles.maintenanceSuccessBody}>
        {`Removed ${maintenanceRemovedTotal(result)} row(s): ${detail}. Devices must sign in again.`}
      </text>
    </view>
  );
}

export function ActorMaintenanceActions({
  ptid,
  backend,
  onMutated,
}: ActorMaintenanceActionsProps) {
  const [mode, setMode] = useState<PanelMode>('closed');
  const [phase, setPhase] = useState<RunPhase>('idle');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<ActorMaintenanceResult | null>(null);

  if (!ptid) return null;

  const openMode = (next: Exclude<PanelMode, 'closed'>) => {
    setMode(next);
    setPhase('idle');
    setError('');
    setResult(null);
    setToken('');
  };

  const close = () => {
    setMode('closed');
    setPhase('idle');
    setError('');
    setResult(null);
    setToken('');
  };

  const run = async (operation: ActorMaintenanceOperation) => {
    if (phase === 'working') return;
    setPhase('working');
    setError('');
    try {
      const confirmed = await backend.repairActor({
        ptid,
        operation,
        ...(operation === 'reset-identity-keys' ? { confirm: token.trim() } : {}),
      });
      setResult(confirmed);
      setPhase('done');
      onMutated?.();
    } catch (reason: unknown) {
      setError(errorMessage(reason));
      setPhase('error');
    }
  };

  const resetArmed = isResetConfirmationValid(token);
  const working = phase === 'working';

  return (
    <view style={fdStyles.maintenanceSection}>
      <text style={fdStyles.maintenanceTitle}>Device &amp; key repair</text>

      {mode === 'closed' ? (
        <view style={fdStyles.maintenanceButtonRow}>
          <Button
            style={fdStyles.maintenanceRepairButton}
            onClick={() => openMode('repair')}
          >
            <text style={fdStyles.maintenanceRepairButtonText}>
              Clear verification data
            </text>
          </Button>
          <Button
            style={fdStyles.maintenanceResetButton}
            onClick={() => openMode('reset')}
          >
            <text style={fdStyles.maintenanceResetButtonText}>
              Regenerate key pair
            </text>
          </Button>
        </view>
      ) : null}

      {mode === 'repair' ? (
        <view style={fdStyles.maintenancePanel}>
          <text style={fdStyles.maintenanceHelp}>
            Clears this actor&apos;s device certificates, sessions, device-link
            offers/claims and recovery state. The account, PTID, password and
            relationships are kept. Every device must sign in again; existing
            recovery phrases stop working.
          </text>
          {phase === 'done' && result ? <MaintenanceResultSummary result={result} /> : null}
          {phase === 'error' ? (
            <text style={fdStyles.maintenanceError}>{error}</text>
          ) : null}
          <view style={fdStyles.maintenanceButtonRow}>
            <Button
              disabled={working}
              style={{
                ...fdStyles.maintenanceConfirmButton,
                ...(working ? fdStyles.maintenanceConfirmButtonDisabled : {}),
              }}
              onClick={() => void run('repair-verification')}
            >
              <text style={fdStyles.maintenanceConfirmButtonText}>
                {working ? 'Clearing…' : 'Confirm clear'}
              </text>
            </Button>
            <Button style={fdStyles.maintenanceCancelButton} onClick={close}>
              <text style={fdStyles.maintenanceCancelButtonText}>Cancel</text>
            </Button>
          </view>
        </view>
      ) : null}

      {mode === 'reset' ? (
        <view style={{ ...fdStyles.maintenancePanel, ...fdStyles.maintenanceDangerPanel }}>
          <text style={{ ...fdStyles.maintenanceHelp, ...fdStyles.maintenanceDangerHelp }}>
            Purges the stored identity public-key record and the Station signing
            key, along with all verification state. The Station signing key is
            rebuilt on next use. If the device still holds its root key the PTID
            stays the same and it re-enrolls; if that key was lost or corrupt,
            regenerating creates a new identity (new PTID) whose relationships
            and encrypted history do not carry over.
          </text>
          <text style={fdStyles.maintenanceTokenHint}>
            {`Type ${RESET_IDENTITY_CONFIRM_TOKEN} to enable:`}
          </text>
          <Input
            style={fdStyles.maintenanceInput}
            value={token}
            placeholder={RESET_IDENTITY_CONFIRM_TOKEN}
            onInput={(value: string) => setToken(value)}
          />
          {phase === 'done' && result ? <MaintenanceResultSummary result={result} /> : null}
          {phase === 'error' ? (
            <text style={fdStyles.maintenanceError}>{error}</text>
          ) : null}
          <view style={fdStyles.maintenanceButtonRow}>
            <Button
              disabled={!resetArmed || working}
              style={{
                ...fdStyles.maintenanceConfirmButton,
                ...fdStyles.maintenanceDangerConfirmButton,
                ...(!resetArmed || working ? fdStyles.maintenanceConfirmButtonDisabled : {}),
              }}
              onClick={() => void run('reset-identity-keys')}
            >
              <text style={fdStyles.maintenanceConfirmButtonText}>
                {working ? 'Resetting…' : 'Reset key pair'}
              </text>
            </Button>
            <Button style={fdStyles.maintenanceCancelButton} onClick={close}>
              <text style={fdStyles.maintenanceCancelButtonText}>Cancel</text>
            </Button>
          </view>
        </view>
      ) : null}
    </view>
  );
}
