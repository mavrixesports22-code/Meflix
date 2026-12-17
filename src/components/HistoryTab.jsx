import React, { useMemo, useState } from "react";
import { PlayIcon } from "./Icons.jsx";

export function HistoryTab({
  hidden = false,
  devices = [],
  filterDeviceId = "",
  onClearFilter,
  onSelectUser,
  relativeTime,
}) {
  const [query, setQuery] = useState("");

  const entries = useMemo(() => {
    const items = [];
    for (const d of devices) {
      if (filterDeviceId && d.deviceId !== filterDeviceId) continue;
      const history = Array.isArray(d.watchHistory) ? d.watchHistory : [];
      for (const h of history) {
        items.push({
          deviceId: d.deviceId,
          userName: d.name || "Unnamed user",
          email: d.email || "",
          platform: d.platform || "",
          title: h.title || "Untitled",
          episode: h.episode || "",
          progress: h.progress || 0,
          poster: h.poster || "",
          updatedAt: h.updatedAt || d.lastActiveAt || 0,
        });
      }
      if (d.isWatching && d.currentTitle && !history.some((x) => x.title === d.currentTitle)) {
        items.push({
          deviceId: d.deviceId,
          userName: d.name || "Unnamed user",
          email: d.email || "",
          platform: d.platform || "",
          title: d.currentTitle,
          episode: d.currentEpisode || "",
          progress: d.currentProgress || 0,
          poster: "",
          updatedAt: d.lastActiveAt || Date.now(),
          live: true,
        });
      }
    }
    const q = query.trim().toLowerCase();
    return items
      .filter(
        (item) =>
          !q ||
          [item.title, item.episode, item.userName, item.email, item.platform].some((v) =>
            String(v || "").toLowerCase().includes(q),
          ),
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [devices, filterDeviceId, query]);

  const targetUser = useMemo(
    () => (filterDeviceId ? devices.find((d) => d.deviceId === filterDeviceId) : null),
    [devices, filterDeviceId],
  );

  return (
    <div id="view-history" className="history-tab-view" hidden={hidden}>
      {targetUser && (
        <div className="history-filter-banner">
          <span>
            Showing history for <strong>{targetUser.name || targetUser.deviceId}</strong>
          </span>
          <button
            type="button"
            className="btn-secondary billing-mini-action"
            onClick={() => onClearFilter?.()}
          >
            Show All Users
          </button>
        </div>
      )}

      <div className="concept-search-bar">
        <input
          id="history-search"
          type="search"
          value={query}
          onInput={(e) => setQuery(e.target.value)}
          placeholder="Search movies, shows, or users..."
          aria-label="Search watch history"
        />
        {Boolean(query) && (
          <button type="button" className="search-clear-btn" onClick={() => setQuery("")}>
            ×
          </button>
        )}
      </div>

      <div id="history-list" className="history-list history-tab-list">
        {entries.length === 0 ? (
          <div className="empty-state">
            <p>
              {filterDeviceId
                ? "No viewing history recorded for this user."
                : "No watch history recorded yet across users."}
            </p>
          </div>
        ) : (
          entries.map((item, idx) => (
            <article key={`${item.deviceId}-${item.title}-${idx}`} className="history-row history-tab-row">
              {item.poster ? (
                <img src={item.poster} alt={item.title} className="history-thumb" />
              ) : (
                <div className="history-thumb-placeholder">
                  <PlayIcon size={14} color="#666666" />
                </div>
              )}
              <div className="history-info">
                <div className="history-row-head">
                  <span className="history-title">{item.title}</span>
                  {item.live && <span className="live-watching-tag">● LIVE</span>}
                </div>
                {item.episode && <span className="history-ep">{item.episode}</span>}
                <div className="history-progress-meta">
                  <button
                    type="button"
                    className="history-user-link"
                    onClick={() => onSelectUser?.(item.deviceId)}
                  >
                    {item.userName}
                  </button>
                  <span className="history-progress-pct">Progress: {item.progress}%</span>
                  {item.updatedAt > 0 && (
                    <span className="history-date">{relativeTime(item.updatedAt)}</span>
                  )}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(100, Math.max(5, item.progress || 0))}%` }}
                  />
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
