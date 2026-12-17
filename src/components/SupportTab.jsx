import React, { useEffect, useMemo, useState } from "react";

const CATEGORY_LABELS = {
  payment: "Payment / UTR",
  content: "Playback / Bug",
  request: "Title Request",
  tv: "TV Connect",
  account: "Account / Plan",
  other: "Other",
};

const ADMIN_QUICK_REPLIES = [
  {
    label: "UTR Verified ✓",
    text: "Your 12-digit UTR has been verified and your subscription is now active. Enjoy streaming on Meflix!",
  },
  {
    label: "Invalid UTR",
    text: "We could not match the submitted UTR. Please tap Edit UTR in Payment Status and enter the exact 12-digit UPI Ref No.",
  },
  {
    label: "TV Reset ✓",
    text: "Your previous TV session has been cleared. You can now pair your TV from Account Menu -> Connect TV.",
  },
  {
    label: "Title Fixed ✓",
    text: "Thank you for reporting! We have updated the title/stream—please reopen it and try again.",
  },
];

const STATUS_LABELS = {
  open: "Open",
  in_progress: "Replied",
  resolved: "Resolved",
};

export function SupportTab({
  hidden = false,
  tickets = [],
  messages = [],
  activeTicketId = "",
  onSelectTicket,
  onSendReply,
  onSetStatus,
  onDeleteTicket,
  onInspectUser,
  relativeTime,
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    setReply("");
  }, [activeTicketId]);

  const counts = useMemo(() => {
    let open = 0;
    let replied = 0;
    let resolved = 0;
    let unread = 0;
    for (const t of tickets) {
      if (t.status === "resolved") resolved++;
      else if (t.status === "in_progress") replied++;
      else open++;
      if (t.unreadForAdmin) unread++;
    }
    return { all: tickets.length, open, in_progress: replied, resolved, unread };
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets
      .filter((t) => {
        if (filter !== "all" && (t.status || "open") !== filter) return false;
        if (!q) return true;
        return [t.userName, t.email, t.subject, t.category, t.lastMessage, t.platform].some(
          (val) => String(val || "").toLowerCase().includes(q),
        );
      })
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  }, [tickets, filter, query]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.ticketId === activeTicketId) || null,
    [tickets, activeTicketId],
  );

  if (hidden) return null;

  const submitReply = async (e) => {
    e.preventDefault();
    if (!activeTicket || busy) return;
    const text = reply.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    try {
      await onSendReply(activeTicket.ticketId, text);
      setReply("");
    } catch (err) {
      setError(err?.message || "Could not send reply.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="view-support" className="support-tab-view">
      <div className="status-filter-chips support-filters" role="tablist" aria-label="Ticket filters">
        {[
          { key: "all", label: "All", count: counts.all },
          { key: "open", label: "Open", count: counts.open },
          { key: "in_progress", label: "Replied", count: counts.in_progress },
          { key: "resolved", label: "Resolved", count: counts.resolved },
        ].map((chip) => (
          <button
            key={chip.key}
            type="button"
            role="tab"
            aria-selected={filter === chip.key}
            className={`filter-chip ${filter === chip.key ? "active" : ""}`}
            onClick={() => setFilter(chip.key)}
          >
            <span>{chip.label}</span>
            {chip.count > 0 && <span className="chip-count">{chip.count}</span>}
          </button>
        ))}
      </div>

      <div className="concept-search-bar support-search">
        <input
          id="support-search"
          type="search"
          value={query}
          onInput={(e) => setQuery(e.target.value)}
          placeholder="Search tickets by user, email, or problem..."
          aria-label="Search support tickets"
        />
        {Boolean(query) && (
          <button type="button" className="search-clear-btn" onClick={() => setQuery("")}>
            ×
          </button>
        )}
      </div>

      {!activeTicket ? (
        <div id="support-list" className="support-ticket-list">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <p>
                {tickets.length === 0
                  ? "No customer support messages yet. Tickets sent from the app appear here live."
                  : "No matching tickets in this filter."}
              </p>
            </div>
          ) : (
            filtered.map((ticket) => {
              const st = ticket.status || "open";
              const cat = CATEGORY_LABELS[ticket.category] || ticket.category || "Support";
              return (
                <article
                  key={ticket.ticketId}
                  className={`support-ticket-card ${ticket.unreadForAdmin ? "unread" : ""}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectTicket(ticket.ticketId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectTicket(ticket.ticketId);
                    }
                  }}
                >
                  <div className="support-card-top">
                    <div className="support-card-title-row">
                      {ticket.unreadForAdmin && <span className="support-unread-dot" />}
                      <h3 className="support-ticket-subject">{ticket.subject || "Support Request"}</h3>
                    </div>
                    <span className={`support-status-badge status-${st}`}>
                      {STATUS_LABELS[st] || st}
                    </span>
                  </div>
                  <div className="support-card-meta">
                    <span className="plan-chip plan-chip-paid">{cat}</span>
                    {ticket.planTier && ticket.planTier !== "none" && (
                      <span className="support-meta-text">{ticket.planTier.toUpperCase()}</span>
                    )}
                    <span className="support-meta-text">
                      {ticket.userName || "Member"}
                      {ticket.email ? ` · ${ticket.email}` : ""}
                    </span>
                  </div>
                  <p className="support-last-msg">{ticket.lastMessage || ""}</p>
                  <div className="support-card-foot">
                    <span>{ticket.platform || "App"}</span>
                    <span>{relativeTime(ticket.updatedAt || ticket.createdAt)}</span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div id="support-thread" className="support-thread-view">
          <div className="support-thread-header">
            <button
              type="button"
              className="btn-secondary billing-mini-action"
              onClick={() => onSelectTicket("")}
            >
              ← All Tickets
            </button>
            <div className="support-thread-actions">
              {onInspectUser && activeTicket.ownerUid && (
                <button
                  type="button"
                  className="btn-secondary billing-mini-action"
                  onClick={() => onInspectUser(activeTicket.ownerUid)}
                >
                  Manage User
                </button>
              )}
              {activeTicket.status !== "resolved" ? (
                <button
                  type="button"
                  className="btn-secondary billing-mini-action"
                  onClick={() => void onSetStatus(activeTicket.ticketId, "resolved")}
                >
                  Mark Resolved
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-secondary billing-mini-action"
                  onClick={() => void onSetStatus(activeTicket.ticketId, "open")}
                >
                  Reopen
                </button>
              )}
              <button
                type="button"
                className="btn-danger billing-mini-action"
                onClick={() => onDeleteTicket(activeTicket)}
              >
                Delete
              </button>
            </div>
          </div>

          <div className="support-thread-summary">
            <div className="support-card-top">
              <h3 className="support-ticket-subject">{activeTicket.subject}</h3>
              <span className={`support-status-badge status-${activeTicket.status || "open"}`}>
                {STATUS_LABELS[activeTicket.status || "open"]}
              </span>
            </div>
            <p className="support-meta-text">
              {activeTicket.userName}
              {activeTicket.email ? ` · ${activeTicket.email}` : ""} ·{" "}
              {CATEGORY_LABELS[activeTicket.category] || activeTicket.category} ·{" "}
              {activeTicket.platform || "App"}
            </p>
          </div>

          <div className="support-messages-box">
            {messages.length === 0 ? (
              <p className="support-meta-text">Loading chat messages…</p>
            ) : (
              messages.map((msg) => {
                const isAdmin = msg.senderRole === "admin";
                const isAssistant = msg.senderRole === "assistant";
                const fromTeam = isAdmin || isAssistant;
                return (
                  <div
                    key={msg.id}
                    className={`support-bubble-row ${fromTeam ? "from-admin" : "from-user"}`}
                  >
                    <div className={`support-bubble ${fromTeam ? "admin" : "user"}`}>
                      <div className="support-bubble-sender">
                        {isAssistant
                          ? "Meflix AI Assistant"
                          : isAdmin
                            ? "Admin Support"
                            : activeTicket.userName || "Customer"}
                      </div>
                      <p className="support-bubble-text">{msg.text}</p>
                      <span className="support-bubble-time">
                        {msg.createdAt
                          ? new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {error && (
            <p className="pin-error" role="alert">
              {error}
            </p>
          )}

          <div className="support-quick-replies">
            {ADMIN_QUICK_REPLIES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="btn-secondary billing-mini-action"
                disabled={busy}
                onClick={() => setReply(preset.text)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form id="support-reply-form" onSubmit={submitReply} className="support-reply-form">
            <input
              id="support-reply-input"
              type="text"
              className="pin-input"
              placeholder="Write your reply to customer…"
              value={reply}
              onInput={(e) => setReply(e.target.value)}
              disabled={busy}
              maxLength={2000}
            />
            <button
              id="support-reply-send"
              type="submit"
              className="btn-primary-red"
              disabled={busy || !reply.trim()}
            >
              {busy ? "Sending…" : "Send"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
