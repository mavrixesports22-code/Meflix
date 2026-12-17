import React, { useEffect, useState } from "react";
import {
  BillingFormFields,
  buildBillingPayload,
  makeInitialBillingState,
} from "./BillingEditorForm.jsx";

export function BillingModal({ open, onClose, onLoad, onSave }) {
  const [form, setForm] = useState(() => makeInitialBillingState());
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    onLoad()
      .then((data) => {
        if (active) setForm(makeInitialBillingState(data || {}));
      })
      .catch(() => {
        if (active) setError("Could not load UPI & plan settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, onLoad]);

  const resetDefaults = () => {
    setError("");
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
      onClose();
    } catch {
      setError("Could not save remote plan settings. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      id="billing-modal"
      className="sub-modal"
      open={open}
      style={{ display: open ? "flex" : "none" }}
      onClick={(e) => {
        if (e.target?.id === "billing-modal") onClose();
      }}
    >
      <div className="sub-modal-card billing-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="sub-modal-header">
          <div>
            <span className="sub-modal-eyebrow">Live Remote Control · Zero App Update</span>
            <h2 className="sub-modal-title">UPI, Plans & Providers</h2>
          </div>
          <button
            type="button"
            className="close-sub-modal-btn"
            onClick={onClose}
            aria-label="Close UPI settings"
          >
            ×
          </button>
        </div>
        <form id="billing-form" onSubmit={handleSubmit} className="pin-update-form">
          <BillingFormFields
            form={form}
            setForm={setForm}
            busy={busy}
            loading={loading}
            idPrefix="billing"
          />
          {error && <p className="pin-error">{error}</p>}
          <div className="sub-modal-footer">
            <button type="button" className="btn-secondary" onClick={resetDefaults} disabled={busy || loading}>
              Reset Defaults
            </button>
            <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button id="save-billing" type="submit" className="btn-primary-red" disabled={busy || loading}>
              {busy ? "Publishing…" : "Publish Live to All Users"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
