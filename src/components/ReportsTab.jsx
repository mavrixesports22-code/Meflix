import React, { useMemo } from "react";
import { computeAdminReports } from "../utils/adminReports.js";
import { ExportIcon } from "./Icons.jsx";

function formatPurchaseDate(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export function ReportsTab({
  hidden = false,
  devices = [],
  clock = Date.now(),
  onExportUtrCsv,
}) {
  const report = useMemo(() => computeAdminReports(devices, clock), [devices, clock]);

  return (
    <div id="view-reports" className="reports-tab-view" hidden={hidden}>
      <div className="reports-kpi-grid">
        <article className="reports-kpi-card">
          <span className="reports-kpi-label">Total Revenue</span>
          <strong id="report-revenue" className="reports-kpi-value">
            ₹{report.verifiedRevenueInr}
          </strong>
        </article>
        <article className="reports-kpi-card">
          <span className="reports-kpi-label">Paid Subscribers</span>
          <strong id="report-utr-users" className="reports-kpi-value">
            {report.verifiedUtrCount}
          </strong>
        </article>
        <article className="reports-kpi-card">
          <span className="reports-kpi-label">Pending Verification</span>
          <strong id="report-pending-utr" className="reports-kpi-value">
            {report.pendingUtrCount} · ₹{report.pendingUtrRevenueInr}
          </strong>
        </article>
        <article className="reports-kpi-card">
          <span className="reports-kpi-label">VIP / Admin Active</span>
          <strong id="report-manual-grants" className="reports-kpi-value">
            {report.manualGrantCount}
          </strong>
        </article>
      </div>

      <article className="reports-section-card">
        <header className="reports-section-head">
          <h3>Plan & Cycle Revenue</h3>
        </header>
        <div className="reports-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>Active</th>
                <th>Purchased</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {["standard", "premium", "vip_bypass"].map((key) => {
                const row = report.plans[key];
                return (
                  <tr key={key}>
                    <td><strong>{row.label}</strong></td>
                    <td>{row.activeUsers}</td>
                    <td>{row.utrUsers}</td>
                    <td>₹{row.revenueInr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="reports-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cycle</th>
                <th>Purchased</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {["1m", "6m", "1y"].map((cid) => {
                const row = report.cycles[cid];
                return (
                  <tr key={cid}>
                    <td>{row.label}</td>
                    <td>{row.count}</td>
                    <td>₹{row.revenueInr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>

      <article className="reports-section-card">
        <header className="reports-section-head">
          <h3>Fleet Breakdown</h3>
        </header>
        <div className="reports-table-wrap">
          <table>
            <tbody>
              <tr>
                <td>Active / Pending</td>
                <td>{report.activeCount} / {report.pendingCount}</td>
                <td>Expired / Paused</td>
                <td>{report.expiredCount} / {report.pausedCount}</td>
              </tr>
              <tr>
                <td>Mobile / TV</td>
                <td>{report.mobileCount} / {report.tvCount}</td>
                <td>Google / Email</td>
                <td>{report.googleCount} / {report.emailCount}</td>
              </tr>
              <tr>
                <td>Declined Payments</td>
                <td>{report.invalidUtrCount}</td>
                <td>Total Users</td>
                <td>{report.totalUsers}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <article className="reports-section-card">
        <header className="reports-section-head">
          <h3>Plan Purchases ({report.transactions.length})</h3>
          {onExportUtrCsv && (
            <button
              id="export-utr-csv"
              type="button"
              className="outline"
              onClick={() => onExportUtrCsv(report.transactions)}
            >
              <ExportIcon size={14} color="#012C54" />
              <span>Export CSV</span>
            </button>
          )}
        </header>
        {report.transactions.length === 0 ? (
          <p className="empty-state">No plan purchases recorded yet.</p>
        ) : (
          <div className="reports-table-wrap">
            <table id="reports-utr-table">
              <thead>
                <tr>
                  <th>Subscriber</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {report.transactions.slice(0, 50).map((tx) => (
                  <tr key={`${tx.deviceId}-${tx.utr || tx.timestamp}`}>
                    <td>
                      <div><strong>{tx.name}</strong></div>
                      {tx.email && <small>{tx.email}</small>}
                    </td>
                    <td>{tx.planLabel} · {tx.cycleLabel}</td>
                    <td>₹{tx.amount}</td>
                    <td>{tx.status}</td>
                    <td>{formatPurchaseDate(tx.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
