import React, { useEffect, useState, useCallback } from "react";
import {
  BillingFormFields,
  buildBillingPayload,
  makeInitialBillingState,
} from "./BillingEditorForm.jsx";

export function PlansTab({ hidden = false, initialData = null, onLoad, onSave }) {
  const [form, setForm] = useState(() => makeInitialBillingState(initialData || {}));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState(null);

  const updateForm = useCallback((updater) => {
    setDirty(true);
    setForm(updater);
  }, []);

  const reload = useCallback(async () => {
    if (!onLoad) return;
    setLoading(true);
    setError("");
    try {
      const data = await onLoad();
      setForm(makeInitialBillingState(data || {}));
      setDirty(false);
    } catch {
      setError("Could not load live plans from Firestore.");
    } finally {
      setLoading(false);
    }
  }, [onLoad]);

  useEffect(() => {
    if (initialData && !dirty) setForm(makeInitialBillingState(initialData));
  }, [initialData, dirty]);

  useEffect(() => {
    if (!hidden && onLoad && !initialData && !dirty) {
      void reload();
    }
  }, [hidden, onLoad, initialData, dirty, reload]);

  const resetDefaults = () => {
    setError("");
    setDirty(true);
    setForm((prev) => makeInitialBillingState({ upiId: prev.upiId, payeeName: prev.payeeName }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy || loading) return;
    setError("");
    const result = buildBillingPayload(form);
    if (result.error) {
      setError(result.error);
      return;
    }
    setBusy(true);
    try {
      await onSave(result.payload);
      setDirty(false);
      setSavedAt(Date.now());
    } catch {
      setError("Could not publish plan changes. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  if (hidden) return null;

  return (
    <div id="view-plans" className="plans-tab-view">
      <div className="plans-status-bar">
        <div className="plans-status-actions">
          <span className={`plans-live-pill ${form.paymentsEnabled ? "live" : "paused"}`}>
            {form.paymentsEnabled ? "● Live · Accepting Payments" : "❚❚ Payments Paused"}
          </span>
          {dirty && <span className="plans-dirty-pill">● Unsaved changes</span>}
        </div>
        <div className="plans-status-actions">
          <button
            type="button"
            className="btn-secondary billing-mini-action"
            onClick={() => void reload()}
            disabled={busy || loading}
          >
            {loading ? "Loading…" : "Reload Live"}
          </button>
          <button
            type="button"
            className="btn-secondary billing-mini-action"
            onClick={resetDefaults}
            disabled={busy || loading}
          >
            Reset Defaults
          </button>
          <button
            type="submit"
            form="plans-form"
            className="btn-primary-red billing-mini-action"
            disabled={busy || loading}
          >
            {busy ? "Publishing…" : "Publish Live"}
          </button>
        </div>
      </div>

      <form id="plans-form" onSubmit={handleSubmit} className="plans-tab-form">
        <BillingFormFields
          form={form}
          setForm={updateForm}
          busy={busy}
          loading={loading}
          idPrefix="plans"
        />

        {error && (
          <p className="pin-error" role="alert">
            {error}
          </p>
        )}
        {savedAt && !error && (
          <p className="plans-saved-note" role="status">
            Published live to all users at {new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.
          </p>
        )}

        <div className="plans-publish-bar">
          <button
            id="publish-plans"
            type="submit"
            className="btn-primary-red plans-publish-btn"
            disabled={busy || loading}
          >
            {busy ? "Publishing Live…" : "Publish Live to All Users"}
          </button>
        </div>
      </form>
    </div>
  );
}
