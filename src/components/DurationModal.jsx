import React, { useState, useEffect, useRef } from "react";
import { CloseIcon, CheckIcon } from "./Icons.jsx";
import { SUBSCRIPTION_PLANS, cycleLabel } from "../../public/model.js";

export const PLAN_TIERS = [
  SUBSCRIPTION_PLANS.basic,
  SUBSCRIPTION_PLANS.standard,
  SUBSCRIPTION_PLANS.premium,
  SUBSCRIPTION_PLANS.vip_bypass,
];

export const DURATION_PRESETS = [
  {
    id: "30d",
    label: "1 Month",
    subtitle: "30 days",
    cycle: "1m",
    days: "30",
  },
  {
    id: "180d",
    label: "6 Months",
    subtitle: "180 days",
    cycle: "6m",
    days: "180",
  },
  {
    id: "7d",
    label: "7 days",
    subtitle: "1-week pass",
    days: "7",
  },
  {
    id: "perm",
    label: "No expiry",
    subtitle: "Special / Lifetime VIP",
    days: "permanent",
  },
  {
    id: "custom",
    label: "Custom duration",
    subtitle: "Choose days",
    days: "custom",
  },
];

export const DurationModal = ({
  device,
  onClose,
  onApprove,
  onRejectPayment,
  onRevoke,
  onSaveNote,
  approvalPatch,
}) => {
  const dialogRef = useRef(null);
  const [selectedPlan, setSelectedPlan] = useState("vip_bypass");
  const [selectedPreset, setSelectedPreset] = useState("perm");
  const [accessMode, setAccessMode] = useState("permanent");
  const [customDays, setCustomDays] = useState("30");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleClose = () => {
    const dialog = dialogRef.current || document.getElementById("details");
    if (dialog) dialog.open = false;
    if (onClose) onClose();
  };

  useEffect(() => {
    const dialog = dialogRef.current || document.getElementById("details");
    if (!dialog) return;

    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
      if (onClose) onClose();
    };

    if (device) {
      dialog.open = true;
      setError("");
      setNote(device.note || "");
      const noteEl = document.getElementById("device-note");
      if (noteEl) noteEl.value = device.note || "";

      const modeEl = document.getElementById("access-mode");
      const daysEl = document.getElementById("access-days");
      const hasSubmittedPayment = device.paymentStatus === "submitted" && Boolean(device.utr);
      const initialPlan =
        (hasSubmittedPayment && device.requestedPlan && SUBSCRIPTION_PLANS[device.requestedPlan]
          ? device.requestedPlan
          : null) ||
        (device.planTier && SUBSCRIPTION_PLANS[device.planTier] ? device.planTier : null) ||
        (device.requestedPlan && SUBSCRIPTION_PLANS[device.requestedPlan]
          ? device.requestedPlan
          : null) ||
        (!device.expiresAt ? "vip_bypass" : "standard");

      setSelectedPlan(initialPlan);

      if (hasSubmittedPayment || (device.expiresAt && initialPlan !== "vip_bypass")) {
        const cycle = device.billingCycle;
        const presetId = cycle === "2y" ? "730d" : cycle === "6m" ? "180d" : "30d";
        const dayStr = cycle === "2y" ? "730" : cycle === "6m" ? "180" : "30";
        setSelectedPreset(presetId);
        setAccessMode("scheduled");
        setCustomDays(dayStr);
        if (modeEl) modeEl.value = "scheduled";
        if (daysEl) daysEl.value = dayStr;
      } else if (!device.expiresAt || initialPlan === "vip_bypass") {
        setSelectedPreset("perm");
        setAccessMode("permanent");
        if (modeEl) modeEl.value = "permanent";
      } else {
        setSelectedPreset("30d");
        setAccessMode("scheduled");
        setCustomDays("30");
        if (modeEl) modeEl.value = "scheduled";
      }
    } else {
      dialog.open = false;
    }
  }, [device, onClose]);

  useEffect(() => {
    if (!device) return;
    const onPop = () => handleClose();
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [device]);

  const handleSelectPreset = (preset) => {
    setSelectedPreset(preset.id);
    const modeEl = document.getElementById("access-mode");
    const daysEl = document.getElementById("access-days");
    const fieldEl = document.getElementById("duration-field");

    if (preset.id === "perm") {
      setAccessMode("permanent");
      if (modeEl) modeEl.value = "permanent";
      if (fieldEl) fieldEl.hidden = true;
    } else if (preset.id === "custom") {
      setAccessMode("scheduled");
      if (modeEl) modeEl.value = "scheduled";
      if (fieldEl) fieldEl.hidden = false;
    } else {
      setAccessMode("scheduled");
      setCustomDays(String(Math.round(Number(preset.days))));
      if (modeEl) modeEl.value = "scheduled";
      if (daysEl) daysEl.value = String(Math.round(Number(preset.days)));
      if (fieldEl) fieldEl.hidden = true;
    }
  };

  const handleSelectPlan = (tier) => {
    setSelectedPlan(tier.id);
    if (tier.id === "vip_bypass") {
      handleSelectPreset(DURATION_PRESETS[4]);
    } else if (selectedPreset === "perm") {
      handleSelectPreset(DURATION_PRESETS[0]);
    }
  };

  const handleSave = async () => {
    const currentDev = device;
    if (!currentDev) return;
    setBusy(true);
    setError("");
    try {
      const mode =
        (typeof document !== "undefined" &&
          document.getElementById("access-mode")?.value) ||
        accessMode;
      const days =
        mode === "permanent"
          ? undefined
          : Number(
              (typeof document !== "undefined" &&
                document.getElementById("access-days")?.value) ||
                customDays,
            ) || 30;
      const matchedCycle = days === 730 ? "2y" : days === 180 ? "6m" : days === 30 ? "1m" : currentDev.billingCycle;
      const planOptions = {
        planTier: selectedPlan,
        ...(matchedCycle ? { billingCycle: matchedCycle } : {}),
        ...(currentDev.utr ? { verifiedUtr: currentDev.utr } : {}),
        ...(currentDev.planAmount ? { priceInr: currentDev.planAmount } : {}),
      };
      const patch = approvalPatch(mode, days, Date.now(), planOptions);
      await onApprove(currentDev.deviceId, patch);
      handleClose();
    } catch (err) {
      setError(err.message || "Failed to apply access pass.");
    } finally {
      setBusy(false);
    }
  };

  const hasPendingUtr = Boolean(device?.paymentStatus === "submitted" && device?.utr);
  const requestedMeta = device?.requestedPlan ? SUBSCRIPTION_PLANS[device.requestedPlan] : null;

  return (
    <dialog
      id="details"
      ref={dialogRef}
      className="sub-modal"
      open={Boolean(device)}
      style={{ display: device ? "flex" : "none" }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      <div className="sub-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="sub-modal-header">
          <div>
            <span className="sub-modal-eyebrow">Manage plan & access</span>
            <h2 id="detail-name" className="sub-modal-title">
              {device ? device.name || device.deviceId : "Device Details"}
            </h2>
          </div>
          <button
            type="button"
            className="close-sub-modal-btn"
            onClick={handleClose}
            aria-label="Close dialog"
          >
            <CloseIcon size={16} color="#888888" />
          </button>
        </div>

        <div className="sub-modal-body">
          {device?.email && <p className="sub-modal-sub">{device.email}</p>}

          {hasPendingUtr && (
            <div className="utr-review-box">
              <div className="utr-review-top">
                <span className="utr-review-badge">UPI Payment Submitted</span>
                <strong>
                  {requestedMeta?.name || device.requestedPlan} · {cycleLabel(device.billingCycle)} · ₹{device.planAmount || requestedMeta?.priceInr || 69}
                </strong>
              </div>
              <p className="utr-review-code">
                UTR / Ref: <code>{device.utr}</code>
              </p>
              {onRejectPayment && (
                <button
                  type="button"
                  className="btn-secondary utr-reject-btn"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await onRejectPayment(device.deviceId);
                      handleClose();
                    } catch (err) {
                      setError(err.message || "Could not reject UTR.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Mark UTR Invalid
                </button>
              )}
            </div>
          )}

          <p className="pin-label" style={{ marginBottom: "6px" }}>
            SUBSCRIPTION TIER OR ADMIN VIP BYPASS
          </p>
          <div className="plan-tiers-grid">
            {PLAN_TIERS.map((tier) => {
              const active = selectedPlan === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  disabled={busy}
                  className={`duration-option ${active ? "active" : ""} ${tier.isBypass ? "vip-tier-btn" : ""}`}
                  aria-pressed={active}
                  onClick={() => handleSelectPlan(tier)}
                >
                  <div className="duration-info">
                    <strong className="duration-label">
                      {tier.name} {tier.isBypass ? "★" : `· ₹${tier.prices["1m"]}/mo`}
                    </strong>
                    <span className="duration-sub">{tier.summary}</span>
                  </div>
                  {active && <CheckIcon size={14} color="#C6001B" />}
                </button>
              );
            })}
          </div>

          <p className="pin-label" style={{ marginTop: "12px", marginBottom: "6px" }}>
            PASS DURATION
          </p>
          <div id="presets-grid" className="duration-presets-grid">
            {DURATION_PRESETS.map((preset) => {
              const isTarget = selectedPreset === preset.id;
              return (
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={isTarget}
                  key={preset.id}
                  className={`duration-option ${isTarget ? "active" : ""}`}
                  data-days={preset.days}
                  onClick={() => handleSelectPreset(preset)}
                >
                  <div className="duration-info">
                    <strong className="duration-label">{preset.label}</strong>
                    <span className="duration-sub">{preset.subtitle}</span>
                  </div>
                  {isTarget && <CheckIcon size={14} color="#E50914" />}
                </button>
              );
            })}
          </div>

          <div className="access-mode-row" hidden>
            <select
              id="access-mode"
              value={accessMode}
              onChange={(e) => {
                setAccessMode(e.target.value);
                handleSelectPreset(
                  e.target.value === "permanent"
                    ? DURATION_PRESETS[4]
                    : DURATION_PRESETS[0],
                );
              }}
            >
              <option value="permanent">Permanent access</option>
              <option value="scheduled">Scheduled access</option>
            </select>
          </div>

          <div
            id="duration-field"
            className="custom-days-box"
            hidden={selectedPreset !== "custom"}
          >
            <label htmlFor="access-days" className="pin-label">
              CUSTOM DURATION (DAYS)
            </label>
            <div className="custom-days-row">
              <input
                id="access-days"
                type="number"
                min="1"
                max="3650"
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                className="custom-days-input"
              />
              <span className="unit-label">Days</span>
            </div>
          </div>

          <div className="note-field-wrap" style={{ marginTop: "12px" }}>
            <details className="request-details">
              <summary>Request details</summary>
              <dl>
                <dt>Sign-in</dt>
                <dd>{device?.signInMethod || "Account"}</dd>
                <dt>Platform</dt>
                <dd>{device?.platform || "Not recorded"}</dd>
                <dt>Request ID</dt>
                <dd>{device?.deviceId}</dd>
                {device?.verifiedUtr && (
                  <>
                    <dt>Last Verified UTR</dt>
                    <dd>{device.verifiedUtr}</dd>
                  </>
                )}
                <dt>Requested</dt>
                <dd>
                  {device?.requestedAt
                    ? new Date(device.requestedAt).toLocaleString()
                    : "Not recorded"}
                </dd>
              </dl>
            </details>
            <label htmlFor="device-note" className="pin-label">
              PRIVATE NOTE
            </label>
            <textarea
              id="device-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Private note..."
              className="pin-input"
              style={{ width: "100%", height: "60px", marginTop: "4px" }}
              rows={2}
            />
            <div style={{ marginTop: "6px", textAlign: "right" }}>
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={async () => {
                  const currentDev = device;
                  const noteVal =
                    (document.getElementById("device-note")?.value !== undefined
                      ? document.getElementById("device-note").value
                      : note) || "";
                  if (currentDev && onSaveNote) {
                    setBusy(true);
                    setError("");
                    try {
                      await onSaveNote(currentDev.deviceId, noteVal);
                    } catch (cause) {
                      setError(cause.message || "Could not save note.");
                    } finally {
                      setBusy(false);
                    }
                  }
                }}
              >
                Save note
              </button>
            </div>
          </div>

          {error && (
            <p id="detail-error" className="pin-error">
              {error}
            </p>
          )}
        </div>

        <div className="sub-modal-footer">
          <button
            id="revoke"
            type="button"
            className="btn-danger-outline"
            onClick={() => {
              if (device && onRevoke) onRevoke(device.deviceId);
            }}
          >
            Pause access
          </button>
          <button
            id="approve"
            type="button"
            className="btn-primary-red"
            onClick={handleSave}
            disabled={busy}
          >
            <CheckIcon size={14} color="#FFFFFF" />
            <span>
              {busy
                ? "Saving…"
                : hasPendingUtr
                  ? "Verify UTR & Activate"
                  : selectedPlan === "vip_bypass"
                    ? "Grant VIP Bypass"
                    : "Apply Plan"}
            </span>
          </button>
        </div>
      </div>
    </dialog>
  );
};
