import React from "react";
import {
  HomeIcon,
  AlertCircleIcon,
  ClockIcon,
  WalletIcon,
  ActivityIcon,
  MessageSquareIcon,
  TvIcon,
  SettingsIcon,
  CheckIcon,
  PauseIcon,
} from "./Icons.jsx";

export const BottomNavBar = ({
  currentTab,
  onSelectTab,
  pendingCount = 0,
  supportCount = 0,
  tvCount = 0,
}) => {
  const navItems = [
    {
      key: "all",
      id: "tab-all",
      label: "Home",
      icon: <HomeIcon size={18} />,
      badge: pendingCount > 0 ? pendingCount : null,
      isAmber: pendingCount > 0,
    },
    {
      key: "plans",
      id: "tab-plans",
      label: "Plans",
      icon: <WalletIcon size={18} />,
      badge: null,
    },
    {
      key: "reports",
      id: "tab-reports",
      label: "Reports",
      icon: <ActivityIcon size={18} />,
      badge: null,
    },
    {
      key: "history",
      id: "tab-history",
      label: "History",
      icon: <ClockIcon size={18} />,
      badge: null,
    },
    {
      key: "support",
      id: "tab-support",
      label: "Support",
      icon: <MessageSquareIcon size={18} />,
      badge: supportCount > 0 ? supportCount : null,
      isRed: supportCount > 0,
    },
    {
      key: "tvs",
      id: "tab-tvs",
      label: "TVs",
      icon: <TvIcon size={18} />,
      badge: tvCount > 0 ? tvCount : null,
    },
    {
      key: "pin",
      id: "tab-pin",
      label: "Settings",
      icon: <SettingsIcon size={18} />,
      badge: null,
    },
  ];

  return (
    <nav className="minimal-bottom-nav" aria-label="Mobile Navigation">
      <div className="bottom-nav-inner">
        {navItems.map((item) => {
          const isActive = currentTab === item.key;
          return (
            <button
              id={item.id}
              key={item.key}
              type="button"
              className={`bottom-nav-item ${isActive ? "active" : ""}`}
              aria-pressed={isActive}
              onClick={() => onSelectTab(item.key)}
            >
              <div className="nav-icon-wrap">
                {item.icon}
                {item.badge && (
                  <span
                    className={`nav-badge ${item.isRed ? "badge-red" : ""} ${item.isAmber ? "badge-amber" : ""}`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="nav-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const StatusFilterChips = ({
  currentTab,
  onSelectTab,
  totalCount = 0,
  approvedCount = 0,
  paidCount = 0,
  vipCount = 0,
  expiredCount = 0,
  rejectedCount = 0,
}) => {
  return (
    <div className="status-filter-chips" role="tablist" aria-label="Status filters">
      <button
        type="button"
        className={`filter-chip ${currentTab === "all" ? "active" : ""}`}
        onClick={() => onSelectTab("all")}
        role="tab"
        aria-selected={currentTab === "all"}
      >
        <span>All</span>
        {totalCount > 0 && <span className="chip-count">{totalCount}</span>}
      </button>

      <button
        id="tab-approved"
        type="button"
        className={`filter-chip ${currentTab === "approved" ? "active" : ""}`}
        onClick={() => onSelectTab("approved")}
        role="tab"
        aria-selected={currentTab === "approved"}
      >
        <CheckIcon size={12} color={currentTab === "approved" ? "#FFFFFF" : "#059669"} />
        <span>Active</span>
        {approvedCount > 0 && <span className="chip-count">{approvedCount}</span>}
      </button>

      <button
        id="tab-paid"
        type="button"
        className={`filter-chip ${currentTab === "paid" ? "active" : ""}`}
        onClick={() => onSelectTab("paid")}
        role="tab"
        aria-selected={currentTab === "paid"}
      >
        <span>Paid</span>
        {paidCount > 0 && <span className="chip-count">{paidCount}</span>}
      </button>

      <button
        id="tab-expired"
        type="button"
        className={`filter-chip ${currentTab === "expired" ? "active" : ""}`}
        onClick={() => onSelectTab("expired")}
        role="tab"
        aria-selected={currentTab === "expired"}
      >
        <ClockIcon size={12} color={currentTab === "expired" ? "#FFFFFF" : "#C6001B"} />
        <span>Expired</span>
        {expiredCount > 0 && <span className="chip-count">{expiredCount}</span>}
      </button>

      <button
        id="tab-rejected"
        type="button"
        className={`filter-chip ${currentTab === "rejected" ? "active" : ""}`}
        onClick={() => onSelectTab("rejected")}
        role="tab"
        aria-selected={currentTab === "rejected"}
      >
        <PauseIcon size={12} color={currentTab === "rejected" ? "#FFFFFF" : "#849BB2"} />
        <span>Paused</span>
        {rejectedCount > 0 && <span className="chip-count">{rejectedCount}</span>}
      </button>
    </div>
  );
};

export const NavTabs = BottomNavBar;
