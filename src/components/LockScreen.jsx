import React, { useEffect, useRef, useState } from 'react';
import { adminApi, withDeadline } from '../adminApi.js';
import { MeflixRibbonLogo } from './Icons.jsx';

export const LockScreen = ({ hidden = false, notice, onUnlock }) => {
  const input = useRef(null);
  const attempt = useRef(null);
  const autoBypassRan = useRef(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [showPin, setShowPin] = useState(false);

  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  useEffect(() => () => attempt.current?.abort(), []);

  useEffect(() => {
    if (hidden || notice || autoBypassRan.current || !isLocalHost) return;
    if (typeof navigator === 'undefined' || /jsdom/i.test(navigator.userAgent || '')) return;
    autoBypassRan.current = true;
    void performLogin({ pin: 'dev local', devBypass: true }, 'Opening local dev console…');
  }, [hidden, notice, isLocalHost]);

  const performLogin = async (payload, progressLabel = 'Checking PIN…') => {
    if (attempt.current) return;
    const controller = new AbortController();
    attempt.current = controller;
    setError('');
    setProgress(progressLabel);
    setShowPin(false);
    if (input.current) input.current.value = '';

    try {
      await withDeadline(async (signal) => {
        const { token } = await adminApi('login', payload, null, undefined, { signal });
        if (!token) throw new Error('Unable to verify console access.');
        if (signal.aborted) return;
        setProgress('Opening console…');
        await onUnlock(token, signal);
      }, { signal: controller.signal });
    } catch (cause) {
      setError(cause.message || 'Unable to sign in. Try again.');
    } finally {
      attempt.current = null;
      setProgress('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (attempt.current) return;
    const raw = (input.current.value || '').trim();
    const normalized = raw.toLowerCase();
    if (isLocalHost && (normalized === 'dev' || normalized === 'dev local')) {
      await performLogin({ pin: normalized, devBypass: true }, 'Bypassing local dev PIN…');
      return;
    }
    if (!/^\d{4}$/.test(raw)) {
      setError('Enter a 4-digit PIN.');
      input.current.focus();
      return;
    }
    await performLogin({ pin: raw });
  };

  return (
    <main id="lock" className="auth-page" hidden={hidden} aria-labelledby="unlock-heading">
      <div className="auth-shell">
        <div className="console-brand auth-brand">
          <MeflixRibbonLogo className="auth-brand-logo" />
          <span className="brand-muted">Admin</span>
        </div>
        <section className="auth-panel">
          <div className="auth-heading">
            <h1 id="unlock-heading">Sign in</h1>
            <p>
              {isLocalHost
                ? 'Enter your 4-digit admin PIN or type "dev local" on localhost.'
                : 'Enter your 4-digit admin PIN.'}
            </p>
          </div>
          <form id="login-form" className="auth-form" onSubmit={handleSubmit} aria-busy={Boolean(progress)} noValidate>
            <label htmlFor="pin">Admin PIN</label>
            <div className="auth-input-group">
              <input
                ref={input}
                id="pin"
                name="pin"
                className="pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="current-password"
                pattern={isLocalHost ? undefined : '[0-9]{4}'}
                maxLength={isLocalHost ? 12 : 4}
                required
                readOnly={Boolean(progress)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                onInput={(event) => {
                  const val = event.currentTarget.value;
                  if (!isLocalHost) {
                    event.currentTarget.value = val.replace(/\D/g, '');
                  } else if (!/^\d*$/.test(val) && !/^d(e(v(\s*(l(o(c(a(l)?)?)?)?)?)?)?)?$/i.test(val)) {
                    event.currentTarget.value = val.replace(/\D/g, '');
                  }
                  if (error) setError('');
                }}
              />
              <button
                type="button"
                className="auth-reveal"
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                disabled={Boolean(progress)}
                onClick={() => setShowPin((visible) => !visible)}
              >{showPin ? 'Hide' : 'Show'}</button>
            </div>
            <p id="login-error" className="auth-error" role="alert" hidden={!error}>{error}</p>
            {notice && !error && !progress && <p className="auth-notice" role="status">{notice}</p>}
            <button id="sign-in" className="btn-primary-red" type="submit" disabled={Boolean(progress)}>
              {progress || 'Sign in'}
            </button>
            {isLocalHost && (
              <button
                id="dev-bypass-btn"
                className="auth-dev-bypass"
                type="button"
                disabled={Boolean(progress)}
                onClick={() => performLogin({ pin: 'dev local', devBypass: true }, 'Bypassing local dev PIN…')}
              >
                Dev Local Bypass
              </button>
            )}
            <span className="sr-only" role="status">{progress}</span>
          </form>
        </section>
      </div>
    </main>
  );
};
