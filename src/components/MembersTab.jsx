import React, { useMemo, useState } from "react";
import { isBypassDevice, planMeta, statusOf } from "../../public/model.js";
import { MobileIcon, TrashIcon, TvIcon } from "./Icons.jsx";

const TIER_FILTERS = [
  { key: "all", label: "All Users" },
  { key: "standard", label: "Standard" },
  { key: "premium", label: "Premium" },
];

export function MembersTab({
  hidden = false,
  devices = [],
  clock = Date.now(),
  expirationById,
  onToggleAccess,
  onChangePlan,
  onDelete,
}) {
  const [tierFilter, setTierFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");

  const tierCounts = useMemo(() => {
    const counts = { all: 0, standard: 0, premium: 0 };
    for (const d of devices) {
      const raw = isBypassDevice(d) ? "premium" : d.planTier || d.requestedPlan || "";
      const tier = raw === "basic" ? "standard" : raw;
      counts.all++;
      if (tier in counts) counts[tier]++;
    }
    return counts;
  }, [devices]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devices
      .filter((d) => {
        const raw = isBypassDevice(d) ? "premium" : d.planTier || d.requestedPlan || "";
        const tier = raw === "basic" ? "standard" : raw;
        if (tierFilter !== "all" && tier !== tierFilter) return false;
        if (!q) return true;
        return [d.name, d.email, d.platform, d.planTier, d.requestedPlan, d.utr].some((v) =>
          String(v || "").toLowerCase().includes(q),
        );
      })
      .sort((a, b) => (b.approvedAt || b.requestedAt || 0) - (a.approvedAt || a.requestedAt || 0));
  }, [devices, tierFilter, query]);

  const runAction = async (deviceId, op) => {
    if (busyId) return;
    setBusyId(deviceId);
    try {
      await op();
    } finally {
      setBusyId("");
    }
  };

  return (
    <div id="view-members" className="members-tab-view" hidden={hidden}>
      <div className="members-summary-grid">
        {[
          { id: "standard", label: "Standard", cls: "tier-std" },
          { id: "premium", label: "Premium", cls: "tier-prem" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            className={`member-tier-stat ${item.cls} ${tierFilter === item.id ? "active" : ""}`}
            onClick={() => setTierFilter(tierFilter === item.id ? "all" : item.id)}
          >
            <span className="member-tier-label">{item.label}</span>
            <strong className="member-tier-num">{tierCounts[item.id]}</strong>
          </button>
        ))}
      </div>

      <div className="concept-search-bar">
        <input
          id="members-search"
          type="search"
          value={query}
          onInput={(e) => setQuery(e.target.value)}
          placeholder="Search member by name, email, or plan..."
          aria-label="Search plan members"
        />
        {Boolean(query) && (
          <button type="button" className="search-clear-btn" onClick={() => setQuery("")}>
            ×
          </button>
        )}
      </div>

      <div id="members-list" className="members-list">
        {rows.length === 0 ? (
          <div className="empty-state">
            <p>No users match this subscription tier.</p>
          </div>
        ) : (
          rows.map((d) => {
            const bypass = isBypassDevice(d);
            const rawTier = bypass ? "premium" : d.planTier || d.requestedPlan || "standard";
            const tierId = rawTier === "basic" ? "standard" : rawTier;
            const meta = planMeta(tierId);
            const st = statusOf(d, clock);
            const isAccessOn = st === "approved";
            const exp = expirationById.get(d.deviceId) || { badge: st, cls: st, detail: "" };
            const isTv = /tv|aft|fire/i.test(d.platform || "");
            const span = bypass || (isAccessOn && !d.expiresAt) ? "perm" : d.billingCycle || "1m";

            return (
              <article key={d.deviceId} className="member-row-card">
                <div className="member-row-main">
                  <span className={`device-icon ${isTv ? "device-icon-tv" : "device-icon-mobile"}`}>
                    {isTv ? <TvIcon size={18} color="#012C54" /> : <MobileIcon size={18} color="#C6001B" />}
                  </span>
                  <div className="member-row-copy">
                    <div className="member-row-top">
                      <strong>{d.name || "Unnamed user"}</strong>
                      {bypass ? (
                        <span className="plan-chip plan-chip-paid">Premium</span>
                      ) : meta ? (
                        <span className="plan-chip plan-chip-paid">{meta.name}</span>
                      ) : null}
                      <span className={`access-status ${exp.cls}`}>{exp.badge}</span>
                    </div>
                    <p className="device-subtext">
                      {d.email || d.platform || "No email"}
                      {exp.detail ? ` · ${exp.detail}` : ""}
                    </p>
                  </div>
                </div>

                <div className="member-row-actions">
                  <label className="native-toggle-label">
                    <input
                      type="checkbox"
                      role="switch"
                      className="native-toggle-input"
                      aria-checked={isAccessOn}
                      aria-label={`Member toggle for ${d.name || d.deviceId}`}
                      checked={isAccessOn}
                      disabled={busyId === d.deviceId}
                      onChange={() => void runAction(d.deviceId, () => onToggleAccess(d.deviceId))}
                    />
                    <span>{isAccessOn ? "ON" : "OFF"}</span>
                  </label>
                  {onChangePlan && (
                    <>
                      <select
                        className="native-select"
                        aria-label={`Member plan for ${d.name || d.deviceId}`}
                        value={tierId}
                        disabled={busyId === d.deviceId}
                        onChange={(e) =>
                          void runAction(d.deviceId, () =>
                            onChangePlan(d.deviceId, e.target.value, span),
                          )
                        }
                      >
                        <option value="standard">Standard</option>
                        <option value="premium">Premium</option>
                      </select>

                      <select
                        className="native-select"
                        aria-label={`Member duration for ${d.name || d.deviceId}`}
                        value={span}
                        disabled={busyId === d.deviceId}
                        onChange={(e) =>
                          void runAction(d.deviceId, () =>
                            onChangePlan(d.deviceId, tierId, e.target.value),
                          )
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
                  {onDelete && (
                    <button
                      type="button"
                      className="outline btn-danger-outline card-delete-btn"
                      aria-label={`Delete member ${d.name || d.deviceId}`}
                      onClick={() => onDelete(d.deviceId)}
                    >
                      <TrashIcon size={14} color="#C6001B" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
