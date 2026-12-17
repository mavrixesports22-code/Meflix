import React, { memo, useState } from "react";
import { TvIcon, MobileIcon, TrashIcon } from "./Icons.jsx";
import { cycleLabel, hasPendingPayment, isBypassDevice, planMeta, statusOf } from "../../public/model.js";

function resolveSelectedPlan(device) {
  if (isBypassDevice(device)) return "vip_bypass";
  if (device.planTier === "basic" || device.requestedPlan === "basic") return "standard";
  if (planMeta(device.planTier)) return device.planTier;
  if (planMeta(device.requestedPlan)) return device.requestedPlan;
  return "standard";
}

function resolveSelectedSpan(device) {
  if (isBypassDevice(device) || device.accessMode === "permanent" || (device.status === "approved" && !device.expiresAt)) {
    return "perm";
  }
  if (device.billingCycle === "6m" || device.billingCycle === "1y" || device.billingCycle === "1m") {
    return device.billingCycle;
  }
  return "1m";
}

export const DeviceCard = memo(function DeviceCard({
  device,
  isStreaming,
  expirationDetails: exp,
  relativeTime,
  onOpenDetail,
  onToggleAccess,
  onChangePlan,
  onQuickApprove,
  onRejectPayment,
  onDelete,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const watching = isStreaming(device);
  const account = ["google", "password"].includes(device.signInMethod);
  const method =
    device.signInMethod === "google"
      ? "Google"
      : device.signInMethod === "password"
        ? "Email"
        : "Legacy";
  const tv = /tv|aft|fire/i.test(device.platform || "");
  const activePlan = planMeta(device.planTier);
  const bypass = isBypassDevice(device);
  const pendingPayment = hasPendingPayment(device);
  const requestedPlan = planMeta(device.requestedPlan);
  const isAccessOn = statusOf(device) === "approved";
  const currentPlan = resolveSelectedPlan(device);
  const currentSpan = resolveSelectedSpan(device);

  async function runQuick(event, fn) {
    event?.stopPropagation?.();
    if (busy || !fn) return;
    setBusy(true);
    setError("");
    try {
      await fn(device.deviceId);
    } catch (cause) {
      setError(cause?.message || "Could not update. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className="device-card"
      role="group"
      aria-label={`Manage ${device.name || device.deviceId}`}
    >
      <div className="card-top-row">
        <button
          type="button"
          className="device-identity device-identity-btn"
          aria-label={`Open details for ${device.name || device.deviceId}`}
          onClick={() => onOpenDetail?.(device.deviceId)}
        >
          <span className={`device-icon ${tv ? "device-icon-tv" : "device-icon-mobile"}`}>
            {tv ? <TvIcon size={18} color="#012C54" /> : <MobileIcon size={18} color="#C6001B" />}
          </span>
          <div className="identity-copy">
            <div className="device-title-row">
              <h3>{device.name || "Unnamed request"}</h3>
              {watching && <span className="live-watching-tag">● LIVE</span>}
            </div>
            <p className="device-subtext">{device.email || device.platform || "No email provided"}</p>
          </div>
        </button>

        <div className="card-top-right">
          <span className={`access-status ${exp.cls}`}>{exp.badge}</span>
          {onToggleAccess && (
            <label className="native-toggle-label" title={isAccessOn ? "Turn OFF access" : "Turn ON access"}>
              <input
                type="checkbox"
                role="switch"
                className="native-toggle-input"
                aria-checked={isAccessOn}
                aria-label={`Toggle access for ${device.name || device.deviceId}`}
                checked={isAccessOn}
                disabled={busy}
                onChange={(e) => void runQuick(e, onToggleAccess)}
              />
            </label>
          )}
        </div>
      </div>

      <div className="card-meta-row">
        <span className="card-meta-detail">
          {method} · {bypass ? "VIP" : activePlan?.id === "premium" ? "Premium" : "Standard"} ·{" "}
          {watching
            ? `${device.currentTitle || "Streaming"}${device.currentEpisode ? ` (${device.currentEpisode})` : ""}`
            : `Active ${relativeTime(device.lastActiveAt || device.requestedAt)}`}
          {device.note ? ` · ${device.note}` : ""}
        </span>
      </div>

      {pendingPayment && (
        <div className="card-utr-bar">
          <span className="card-utr-text">
            UTR <strong>{device.utr}</strong> · {requestedPlan?.name || device.requestedPlan || "Paid"} ({cycleLabel(device.billingCycle)}) · ₹{device.planAmount || requestedPlan?.priceInr || 49}
          </span>
          <div className="card-utr-actions">
            {onQuickApprove && (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => void runQuick(e, onQuickApprove)}
              >
                {busy ? "Verifying…" : "Verify UTR"}
              </button>
            )}
            {onRejectPayment && (
              <button
                type="button"
                className="outline secondary"
                disabled={busy}
                onClick={(e) => void runQuick(e, onRejectPayment)}
              >
                Bad UTR
              </button>
            )}
          </div>
        </div>
      )}

      <div className="card-toolbar">
        {onChangePlan && (
          <div className="native-select-group">
            <select
              className="native-select"
              aria-label={`Plan for ${device.name || device.deviceId}`}
              value={currentPlan}
              disabled={busy}
              onChange={(e) =>
                void runQuick(e, (id) =>
                  onChangePlan(id, e.target.value, currentSpan),
                )
              }
            >
              <option value="standard">Standard</option>
              <option value="premium">Premium</option>
              <option value="vip_bypass">VIP</option>
            </select>

            <select
              className="native-select"
              aria-label={`Duration for ${device.name || device.deviceId}`}
              value={currentSpan}
              disabled={busy}
              onChange={(e) =>
                void runQuick(e, (id) =>
                  onChangePlan(id, currentPlan, e.target.value),
                )
              }
            >
              <option value="1m">1 Month</option>
              <option value="6m">6 Months</option>
              <option value="1y">1 Year</option>
              <option value="7d">7 Days</option>
              <option value="perm">No Expiry</option>
            </select>
          </div>
        )}

        <button
          type="button"
          className="outline btn-danger-outline card-delete-btn"
          aria-label={`Delete ${device.name || device.deviceId}`}
          onClick={() => onDelete(device.deviceId)}
        >
          <TrashIcon size={14} color="#C6001B" />
          <span>Delete</span>
        </button>
      </div>

      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
});
