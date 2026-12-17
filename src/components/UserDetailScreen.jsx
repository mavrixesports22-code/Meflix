import React, { useEffect, useState } from "react";
import { TrashIcon, TvIcon, MobileIcon } from "./Icons.jsx";
import {
  cycleLabel,
  hasPendingPayment,
  isBypassDevice,
  planMeta,
  statusOf,
} from "../../public/model.js";

function formatDateTime(ts) {
  if (!ts || !Number.isFinite(Number(ts))) return "—";
  try {
    return new Date(Number(ts)).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function resolveSelectedPlan(device) {
  if (isBypassDevice(device)) return "vip_bypass";
  if (device.planTier === "basic" || device.requestedPlan === "basic") return "standard";
  if (planMeta(device.planTier)) return device.planTier;
  if (planMeta(device.requestedPlan)) return device.requestedPlan;
  return "standard";
}

function resolveSelectedSpan(device) {
  if (
    isBypassDevice(device) ||
    device.accessMode === "permanent" ||
    (device.status === "approved" && !device.expiresAt)
  ) {
    return "perm";
  }
  if (
    device.billingCycle === "6m" ||
    device.billingCycle === "1y" ||
    device.billingCycle === "1m"
  ) {
    return device.billingCycle;
  }
  return "1m";
}

function resolvePaymentLabel(device) {
  if (device.paymentStatus === "verified" || device.verifiedUtr) return "Verified";
  if (device.paymentStatus === "submitted" && device.utr) return "UTR Submitted";
  if (device.paymentStatus === "invalid_utr") return "Invalid UTR";
  if (device.paymentStatus === "paid_manual") return "Manual / Admin";
  return "None";
}

function buildTimeline(device) {
  const rows = [];
  if (Array.isArray(device.history) && device.history.length > 0) {
    for (const item of device.history) {
      rows.push({
        time: item.at || item.timestamp || 0,
        event: item.action || item.event || "Update",
        detail: item.detail || item.note || item.planTier || "—",
      });
    }
  } else {
    if (device.requestedAt) {
      rows.push({
        time: device.requestedAt,
        event: "Account Registered",
        detail: device.requestedPlan ? `Requested ${device.requestedPlan}` : "Initial setup",
      });
    }
    if (device.paymentSubmittedAt || device.utr) {
      rows.push({
        time: device.paymentSubmittedAt || device.requestedAt || 0,
        event: "UTR Submitted",
        detail: device.utr ? `UTR ${device.utr}` : "Payment submitted",
      });
    }
    if (device.paymentVerifiedAt || device.verifiedUtr) {
      rows.push({
        time: device.paymentVerifiedAt || device.approvedAt || 0,
        event: "Payment Verified",
        detail: `UTR ${device.verifiedUtr || device.utr || "—"}`,
      });
    }
    if (device.approvedAt) {
      rows.push({
        time: device.approvedAt,
        event: "Plan Activated",
        detail: `${resolveSelectedPlan(device) === "vip_bypass" ? "VIP" : resolveSelectedPlan(device)} · ${cycleLabel(device.billingCycle)}`,
      });
    }
    if (device.revokedAt) {
      rows.push({
        time: device.revokedAt,
        event: "Access Paused",
        detail: "Paused by admin",
      });
    }
  }
  return rows.sort((a, b) => (b.time || 0) - (a.time || 0));
}

export function UserDetailScreen({
  device,
  tvSessions = [],
  supportTickets = [],
  expirationDetails: exp,
  isStreaming,
  relativeTime,
  onBack,
  onToggleAccess,
  onChangePlan,
  onQuickApprove,
  onRejectPayment,
  onSaveNote,
  onOpenSupportTicket,
  onDelete,
}) {
  const [noteText, setNoteText] = useState(device?.note || "");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setNoteText(device?.note || "");
  }, [device?.deviceId, device?.note]);

  if (!device) return null;

  const isAccessOn = statusOf(device) === "approved";
  const pendingPay = hasPendingPayment(device);
  const tv = /tv|aft|fire/i.test(device.platform || "");
  const watching = isStreaming?.(device);
  const currentPlan = resolveSelectedPlan(device);
  const currentSpan = resolveSelectedSpan(device);
  const planInfo = planMeta(currentPlan);
  const amount =
    device.planAmount ||
    (planInfo ? planInfo.prices?.[currentSpan] ?? planInfo.priceInr ?? 0 : 0);
  const userTVs = tvSessions.filter(
    (s) => s.accountUid && (s.accountUid === device.ownerUid || s.accountUid === device.deviceId),
  );
  const userEmailLower = (device.email || "").trim().toLowerCase();
  const userTickets = supportTickets.filter(
    (t) =>
      (t.ownerUid && (t.ownerUid === device.ownerUid || t.ownerUid === device.deviceId)) ||
      (userEmailLower && (t.userEmail || "").trim().toLowerCase() === userEmailLower),
  );
  const timeline = buildTimeline(device);

  async function runAction(fn) {
    if (busy || !fn) return;
    setBusy(true);
    setFeedback("");
    try {
      await fn();
    } catch (err) {
      setFeedback(err?.message || "Action failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="view-user-detail" className="user-detail-screen" aria-label="User details">
      <div className="user-detail-topbar">
        <button
          id="user-detail-back"
          type="button"
          className="outline"
          onClick={onBack}
        >
          ← Back
        </button>

        <div className="user-detail-actions">
          <span className={`access-status ${exp?.cls || ""}`}>
            {exp?.badge || statusOf(device)}
          </span>
          {onToggleAccess && (
            <label className="native-toggle-label" title={isAccessOn ? "Turn OFF access" : "Turn ON access"}>
              <input
                type="checkbox"
                role="switch"
                className="native-toggle-input"
                checked={isAccessOn}
                disabled={busy}
                onChange={() => void runAction(() => onToggleAccess(device.deviceId))}
              />
            </label>
          )}
        </div>
      </div>

      <article className="user-detail-card">
        <div className="user-detail-hero">
          <span className={`device-icon ${tv ? "device-icon-tv" : "device-icon-mobile"}`}>
            {tv ? <TvIcon size={22} color="#012C54" /> : <MobileIcon size={22} color="#C6001B" />}
          </span>
          <div>
            <h2 className="user-detail-name">{device.name || "Unnamed User"}</h2>
            <p className="user-detail-email">{device.email || "No email provided"}</p>
          </div>
        </div>

        <div className="native-select-group user-detail-controls">
          {onChangePlan && (
            <>
              <select
                className="native-select"
                aria-label="User plan"
                value={currentPlan}
                disabled={busy}
                onChange={(e) =>
                  void runAction(() => onChangePlan(device.deviceId, e.target.value, currentSpan))
                }
              >
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="vip_bypass">VIP</option>
              </select>

              <select
                className="native-select"
                aria-label="User duration"
                value={currentSpan}
                disabled={busy}
                onChange={(e) =>
                  void runAction(() => onChangePlan(device.deviceId, currentPlan, e.target.value))
                }
              >
                <option value="1m">1 Month</option>
                <option value="6m">6 Months</option>
                <option value="1y">1 Year</option>
                <option value="7d">7 Days</option>
                <option value="perm">No Expiry</option>
              </select>
            </>
          )}
        </div>
      </article>

      {pendingPay && (
        <article className="user-detail-card">
          <h3>Pending UTR Verification</h3>
          <p>
            UTR: <strong>{device.utr}</strong> · Amount: <strong>₹{amount}</strong>
          </p>
          <div className="card-utr-actions">
            {onQuickApprove && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => onQuickApprove(device.deviceId))}
              >
                Verify UTR & Activate
              </button>
            )}
            {onRejectPayment && (
              <button
                type="button"
                className="outline secondary"
                disabled={busy}
                onClick={() => void runAction(() => onRejectPayment(device.deviceId))}
              >
                Mark Invalid UTR
              </button>
            )}
          </div>
        </article>
      )}

      <article className="user-detail-card">
        <h3>Plan & Payment</h3>
        <div className="reports-table-wrap">
          <table>
            <tbody>
              <tr>
                <td>Plan</td>
                <td>
                  <strong>
                    {currentPlan === "vip_bypass" ? "VIP" : planInfo?.name || currentPlan}
                  </strong>
                  {" · "}
                  {currentSpan === "perm"
                    ? "No Expiry"
                    : currentSpan === "7d"
                      ? "7 Days"
                      : cycleLabel(currentSpan)}
                </td>
              </tr>
              <tr>
                <td>Payment</td>
                <td>
                  <strong>{resolvePaymentLabel(device)}</strong>
                  {" · "}
                  {currentPlan === "vip_bypass" ? "₹0" : `₹${amount}`}
                </td>
              </tr>
              <tr>
                <td>UTR</td>
                <td><code>{device.verifiedUtr || device.utr || "—"}</code></td>
              </tr>
              <tr>
                <td>Purchased</td>
                <td>{formatDateTime(device.approvedAt || device.paymentVerifiedAt || device.paymentSubmittedAt)}</td>
              </tr>
              <tr>
                <td>Expires</td>
                <td>{device.expiresAt ? formatDateTime(device.expiresAt) : "No Expiry"}</td>
              </tr>
              <tr>
                <td>Last Active</td>
                <td>{relativeTime ? relativeTime(device.lastActiveAt || device.requestedAt) : formatDateTime(device.lastActiveAt)}</td>
              </tr>
              {watching && (
                <tr>
                  <td>Watching</td>
                  <td>{`${device.currentTitle || "Streaming"}${device.currentEpisode ? ` · ${device.currentEpisode}` : ""}`}</td>
                </tr>
              )}
              {device.revokedAt && (
                <tr>
                  <td>Paused At</td>
                  <td>{formatDateTime(device.revokedAt)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>

      {userTickets.length > 0 && (
        <article className="user-detail-card">
          <h3>Customer Support ({userTickets.length})</h3>
          <div className="reports-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {userTickets.map((ticket) => (
                  <tr key={ticket.ticketId}>
                    <td>
                      <div><strong>{ticket.subject || ticket.category || "Support"}</strong></div>
                      {ticket.lastMessage && <small>{ticket.lastMessage}</small>}
                    </td>
                    <td>{ticket.status === "resolved" ? "Resolved" : ticket.status === "in_progress" ? "Replied" : "Open"}</td>
                    <td>{relativeTime ? relativeTime(ticket.updatedAt || ticket.createdAt) : formatDateTime(ticket.updatedAt)}</td>
                    <td>
                      {onOpenSupportTicket && (
                        <button
                          type="button"
                          className="outline"
                          onClick={() => onOpenSupportTicket(ticket.ticketId)}
                        >
                          Open Chat
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {userTVs.length > 0 && (
        <article className="user-detail-card">
          <h3>Connected TVs ({userTVs.length})</h3>
          <div className="reports-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>TV Name</th>
                  <th>Session ID</th>
                  <th>Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {userTVs.map((tvItem) => (
                  <tr key={tvItem.sessionId || tvItem.deviceName}>
                    <td>{tvItem.deviceName || "Smart TV"}</td>
                    <td><code>{tvItem.sessionId || "—"}</code></td>
                    <td>{formatDateTime(tvItem.lastSeenAt || tvItem.pairedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      <article className="user-detail-card">
        <h3>Admin Note</h3>
        <div className="user-detail-note-row">
          <input
            type="text"
            value={noteText}
            placeholder="Add private admin note..."
            disabled={busy}
            onChange={(e) => setNoteText(e.target.value)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void runAction(async () => {
                await onSaveNote?.(device.deviceId, noteText.trim());
                setFeedback("Note saved.");
              })
            }
          >
            Save Note
          </button>
        </div>
        {feedback && <small>{feedback}</small>}
      </article>

      <article className="user-detail-card">
        <h3>History ({timeline.length})</h3>
        {timeline.length === 0 ? (
          <p className="empty-state">No recorded history yet.</p>
        ) : (
          <div className="reports-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Details</th>
                  <th>Date & Time</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((row, idx) => (
                  <tr key={`${row.event}-${row.time}-${idx}`}>
                    <td><strong>{row.event}</strong></td>
                    <td>{row.detail}</td>
                    <td>{formatDateTime(row.time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      {onDelete && (
        <div className="user-detail-footer">
          <button
            type="button"
            className="outline btn-danger-outline"
            disabled={busy}
            onClick={() => onDelete(device.deviceId)}
          >
            <TrashIcon size={14} color="#C6001B" />
            <span>Delete User Record</span>
          </button>
        </div>
      )}
    </section>
  );
}
