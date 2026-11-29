import React, { useEffect, useRef, useState } from 'react';
import { adminApi, withDeadline } from '../adminApi.js';
import { MeflixRibbonLogo } from './Icons.jsx';

export const LockScreen = ({ hidden = false, notice, onUnlock }) => {
  const input = useRef(null);
  const attempt = useRef(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [showPin, setShowPin] = useState(false);

  useEffect(() => () => attempt.current?.abort(), []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (attempt.current) return;
    const pin = input.current.value;
    if (!/^\d{4}$/.test(pin)) {
      setError('Enter a 4-digit PIN.');
      input.current.focus();
      return;
    }

    const controller = new AbortController();
    attempt.current = controller;
    setError('');
    setProgress('Checking PIN…');
    setShowPin(false);
    input.current.value = '';

    try {
      await withDeadline(async (signal) => {
        const { token } = await adminApi('login', { pin }, null, undefined, { signal });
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

  return (
    <main id="lock" className="auth-page" hidden={hidden} aria-labelledby="unlock-heading">
      <div className="auth-shell">
        <div className="console-brand auth-brand">
          <span className="header-brand-mark"><MeflixRibbonLogo size={22} /></span>
          <span>Meflix <span className="brand-muted">Admin</span></span>
        </div>
        <section className="auth-panel">
          <div className="auth-heading">
            <h1 id="unlock-heading">Sign in</h1>
            <p>Enter your 4-digit admin PIN.</p>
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
                pattern="[0-9]{4}"
                maxLength={4}
                required
                readOnly={Boolean(progress)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                onInput={(event) => {
                  event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '');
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
            <span className="sr-only" role="status">{progress}</span>
          </form>
        </section>
      </div>
    </main>
  );
};
