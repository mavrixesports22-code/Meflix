import React, { useState } from 'react';
import {
  RocketIcon,
  ExportIcon,
  RefreshIcon,
  LockIcon,
  CheckIcon,
  ShieldIcon,
} from './Icons.jsx';

export const SecurityPinTab = ({
  hidden = false,
  onUpdatePin,
  onLock,
  onShowReleases,
  onShowBilling,
  onExport,
  onRefresh,
}) => {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    if (e) {
      if (e._meflixHandled) return;
      e._meflixHandled = true;
      if (e.preventDefault) e.preventDefault();
    }

    setNotice(null);
    const errEl = document.getElementById('pin-error');
    if (errEl) errEl.textContent = '';

    const curEl = document.getElementById('current-pin');
    const npEl = document.getElementById('new-pin');
    const cpEl = document.getElementById('confirm-pin');

    const cur = (curEl?.value || '').trim();
    const np = (npEl?.value || '').trim();
    const cp = (cpEl?.value || '').trim();

    if (!np || np.length !== 4 || !/^\d{4}$/.test(np)) {
      const msg = 'Please enter a valid 4-digit PIN.';
      setNotice({ text: msg, isError: true });
      if (errEl) errEl.textContent = msg;
      return;
    }
    if (np !== cp) {
      const msg = 'PINs do not match';
      setNotice({ text: msg, isError: true });
      if (errEl) errEl.textContent = msg;
      return;
    }

    setBusy(true);
    try {
      await onUpdatePin(cur, np);
      setNotice({ text: 'PIN successfully updated in Firebase!', isError: false });
      if (errEl) errEl.textContent = 'PIN successfully updated in Firebase!';

      if (npEl) npEl.value = '';
      if (cpEl) cpEl.value = '';
      if (curEl) curEl.value = '';

      // Lock console immediately
      try { sessionStorage.removeItem('meflix_admin_auth'); } catch {}
      const ws = document.getElementById('workspace');
      if (ws) ws.hidden = true;
      const lk = document.getElementById('lock');
      if (lk) lk.hidden = false;

      if (onLock) onLock('PIN changed. Unlock using your new PIN.');
    } catch (err) {
      const msg = err.message || 'Failed to update PIN.';
      setNotice({ text: msg, isError: true });
      if (errEl) errEl.textContent = msg;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="view-pin" className="settings-tab-view" hidden={hidden}>
      <h3 className="settings-section-heading">App & System</h3>
      <div className="settings-action-list">
        {onShowBilling && (
          <button
            id="billing-nav"
            type="button"
            className="settings-action-row"
            onClick={onShowBilling}
          >
            <div className="settings-action-icon">
              <ShieldIcon size={16} color="#012C54" />
            </div>
            <div className="settings-action-info">
              <span className="settings-action-label">UPI & Plan Pricing</span>
              <span className="settings-action-sub">Set UPI ID and Standard / Premium prices</span>
            </div>
            <span className="settings-action-arrow">›</span>
          </button>
        )}

        {onShowReleases && (
          <button
            id="updates-nav"
            type="button"
            className="settings-action-row"
            onClick={onShowReleases}
          >
            <div className="settings-action-icon">
              <RocketIcon size={16} color="#012C54" />
            </div>
            <div className="settings-action-info">
              <span className="settings-action-label">App Releases</span>
              <span className="settings-action-sub">Manage TV & Mobile APK versions and updates</span>
            </div>
            <span className="settings-action-arrow">›</span>
          </button>
        )}

        {onExport && (
          <button
            id="export"
            type="button"
            className="settings-action-row"
            onClick={onExport}
          >
            <div className="settings-action-icon">
              <ExportIcon size={16} color="#012C54" />
            </div>
            <div className="settings-action-info">
              <span className="settings-action-label">Export Fleet Records</span>
              <span className="settings-action-sub">Download CSV report of all users & plans</span>
            </div>
            <span className="settings-action-arrow">›</span>
          </button>
        )}

        {onRefresh && (
          <button
            id="refresh"
            type="button"
            className="settings-action-row"
            onClick={onRefresh}
          >
            <div className="settings-action-icon">
              <RefreshIcon size={16} color="#012C54" />
            </div>
            <div className="settings-action-info">
              <span className="settings-action-label">Sync Database</span>
              <span className="settings-action-sub">Force immediate refresh with Firebase Firestore</span>
            </div>
            <span className="settings-action-arrow">›</span>
          </button>
        )}
      </div>

      <h3 className="settings-section-heading">Admin Security</h3>
      <form id="pin-form" className="settings-pin-card" onSubmit={handleSubmit}>
        <label>
          Current PIN
          <input id="current-pin" type="password" inputMode="numeric" maxLength={4} placeholder="••••" defaultValue="" />
        </label>
        <label>
          New 4-Digit PIN
          <input id="new-pin" type="password" inputMode="numeric" maxLength={4} placeholder="••••" defaultValue="" />
        </label>
        <label>
          Confirm New PIN
          <input id="confirm-pin" type="password" inputMode="numeric" maxLength={4} placeholder="••••" defaultValue="" />
        </label>
        <p id="pin-error" className={notice?.isError ? 'inline-error' : 'plans-saved-note'}>
          {notice ? notice.text : ''}
        </p>
        <div className="settings-pin-actions">
          <button id="save-pin" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Update PIN'}
          </button>
          {onLock && (
            <button
              id="logout"
              type="button"
              className="outline btn-danger-outline"
              onClick={() => onLock('Console locked.')}
            >
              <LockIcon size={14} color="#DC2626" />
              <span>Lock Console</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
