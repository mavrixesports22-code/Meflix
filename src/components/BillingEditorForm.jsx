import React from "react";
import {
  ALL_PROVIDERS,
  PROVIDER_LABELS,
  SUBSCRIPTION_PLANS,
  formatDeviceSummary,
} from "../../public/model.js";

export const DEFAULT_NOTICES = {
  supportNote: "Pay exact amount via any UPI app, then submit your 12-digit UTR.",
  whyNotice: "Better connectivity, server & maintenance support",
  finePrint:
    "Non-refundable · If any title is missing or returns an error, please adjust or try another provider.",
  paymentsPausedNote:
    "New payments are temporarily paused for maintenance. Please check back shortly.",
};

export const DEFAULT_CYCLE_META = {
  "1m": { label: "1 Month", days: 30, badge: "", enabled: true },
  "6m": { label: "6 Months", days: 180, badge: "Save 22%", enabled: true },
  "1y": { label: "1 Year", days: 365, badge: "Save 35%", enabled: true },
};

export function makeCycleForm(id, saved = {}) {
  const base = DEFAULT_CYCLE_META[id];
  return {
    enabled: typeof saved.enabled === "boolean" ? saved.enabled : base.enabled !== false,
    label: saved.label || base.label,
    days: String(saved.days ?? base.days),
    badge: saved.badge ?? base.badge,
  };
}

export function makePlanForm(id, saved = {}) {
  const base = SUBSCRIPTION_PLANS[id];
  const prices = {
    "1m": saved.prices?.["1m"] ?? saved.priceInr ?? base.prices["1m"],
    "6m": saved.prices?.["6m"] ?? base.prices["6m"],
    "1y": saved.prices?.["1y"] ?? base.prices["1y"],
  };
  return {
    name: saved.name || base.name,
    enabled: saved.enabled !== false,
    popular: saved.popular ?? id === "standard",
    price1m: String(prices["1m"]),
    price6m: String(prices["6m"]),
    price1y: String(prices["1y"]),
    maxMobiles: String(saved.maxMobiles ?? base.maxMobiles ?? 1),
    maxTVs: String(saved.maxTVs ?? base.maxTVs ?? 1),
    providers:
      Array.isArray(saved.providers) && saved.providers.length
        ? saved.providers.filter((p) => ALL_PROVIDERS.includes(p))
        : [...base.providers],
  };
}

export function makeInitialBillingState(data = {}) {
  return {
    upiId: data.upiId || "",
    payeeName: data.payeeName || "Meflix",
    paymentsEnabled: data.paymentsEnabled !== false,
    paymentsPausedNote: data.paymentsPausedNote || DEFAULT_NOTICES.paymentsPausedNote,
    bannerAlert: data.bannerAlert || "",
    supportContact: data.supportContact || "",
    qrEnabled: data.qrEnabled !== false,
    upiAppEnabled: data.upiAppEnabled !== false,
    utrRequired: data.utrRequired !== false,
    supportNote: data.supportNote || DEFAULT_NOTICES.supportNote,
    whyNotice: data.whyNotice || DEFAULT_NOTICES.whyNotice,
    finePrint: data.finePrint || DEFAULT_NOTICES.finePrint,
    cycles: {
      "1m": makeCycleForm("1m", data.cycles?.["1m"]),
      "6m": makeCycleForm("6m", data.cycles?.["6m"]),
      "1y": makeCycleForm("1y", data.cycles?.["1y"]),
    },
    plans: {
      standard: makePlanForm("standard", data.plans?.standard),
      premium: makePlanForm("premium", data.plans?.premium),
    },
  };
}

export function buildBillingPayload(form) {
  const upiId = form.upiId.trim();
  const payeeName = form.payeeName.trim() || "Meflix";
  if (!upiId || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9._-]{2,}$/.test(upiId)) {
    return { error: "Enter a valid UPI ID (e.g. yourname@okaxis)." };
  }

  const builtCycles = {};
  let activeCycles = 0;
  for (const cid of ["1m", "6m", "1y"]) {
    const c = form.cycles[cid];
    const days = Math.round(Number(c.days));
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      return { error: `${cid.toUpperCase()} duration days must be between 1 and 3650.` };
    }
    const label = (c.label || DEFAULT_CYCLE_META[cid].label).trim().slice(0, 24);
    if (c.enabled) activeCycles++;
    builtCycles[cid] = {
      id: cid,
      enabled: Boolean(c.enabled),
      label,
      shortLabel: label,
      days,
      badge: String(c.badge || "").trim().slice(0, 20),
    };
  }
  if (!activeCycles) {
    return { error: "Keep at least one duration cycle active." };
  }

  const builtPlans = {};
  let activeCount = 0;
  for (const id of ["standard", "premium"]) {
    const p = form.plans[id];
    const p1 = Math.round(Number(p.price1m));
    const p6 = Math.round(Number(p.price6m));
    const p1y = Math.round(Number(p.price1y));
    const maxMobiles = Math.max(1, Math.min(10, Math.round(Number(p.maxMobiles) || 1)));
    const maxTVs = Math.max(0, Math.min(5, Math.round(Number(p.maxTVs) || 0)));
    if ([p1, p6, p1y].some((v) => !Number.isFinite(v) || v < 1 || v > 50000)) {
      return { error: `${p.name || id} prices must be between ₹1 and ₹50,000.` };
    }
    if (!p.providers.length) {
      return { error: `Select at least 1 provider for ${p.name || id}.` };
    }
    if (p.enabled) activeCount++;
    builtPlans[id] = {
      name: (p.name || SUBSCRIPTION_PLANS[id].name).trim().slice(0, 30),
      enabled: Boolean(p.enabled),
      popular: Boolean(p.popular),
      priceInr: p1,
      prices: { "1m": p1, "6m": p6, "1y": p1y },
      maxMobiles,
      maxTVs,
      maxDevices: maxMobiles + maxTVs,
      tvAllowed: maxTVs > 0,
      deviceSummary: formatDeviceSummary(maxMobiles, maxTVs),
      providers: p.providers,
    };
  }
  builtPlans.basic = { ...builtPlans.standard, enabled: false };
  if (!activeCount) {
    return { error: "Keep at least one plan active." };
  }

  return {
    payload: {
      upiId,
      payeeName: payeeName.slice(0, 60),
      currency: "INR",
      paymentsEnabled: Boolean(form.paymentsEnabled),
      paymentsPausedNote: form.paymentsPausedNote.trim().slice(0, 180),
      bannerAlert: form.bannerAlert.trim().slice(0, 140),
      supportContact: form.supportContact.trim().slice(0, 100),
      qrEnabled: Boolean(form.qrEnabled),
      upiAppEnabled: Boolean(form.upiAppEnabled),
      utrRequired: Boolean(form.utrRequired),
      supportNote: form.supportNote.trim().slice(0, 180),
      whyNotice: form.whyNotice.trim().slice(0, 140),
      finePrint: form.finePrint.trim().slice(0, 220),
      cycles: builtCycles,
      plans: builtPlans,
      updatedAt: Date.now(),
    },
  };
}

function CycleEditorRow({ cycleId, cycle, onChange, disabled }) {
  const setKey = (key) => (e) => onChange({ ...cycle, [key]: e.target.value });
  return (
    <div className="billing-cycle-row">
      <label className="billing-check">
        <input
          type="checkbox"
          checked={cycle.enabled}
          onChange={(e) => onChange({ ...cycle, enabled: e.target.checked })}
          disabled={disabled}
        />
        <span>{cycleId.toUpperCase()}</span>
      </label>
      <input
        type="text"
        className="pin-input"
        value={cycle.label}
        onInput={setKey("label")}
        placeholder="Label"
        aria-label={`${cycleId} label`}
        disabled={disabled}
      />
      <input
        type="number"
        min="1"
        max="3650"
        className="pin-input"
        value={cycle.days}
        onInput={setKey("days")}
        placeholder="Days"
        aria-label={`${cycleId} days`}
        disabled={disabled}
      />
      <input
        type="text"
        className="pin-input"
        value={cycle.badge}
        onInput={setKey("badge")}
        placeholder="Badge (optional)"
        aria-label={`${cycleId} badge`}
        disabled={disabled}
      />
    </div>
  );
}

function PlanEditorCard({ tierId, plan, onChange, disabled }) {
  const toggleProvider = (provider) => {
    const exists = plan.providers.includes(provider);
    const next = exists
      ? plan.providers.filter((p) => p !== provider)
      : [...plan.providers, provider];
    if (!next.length) return;
    onChange({ ...plan, providers: next });
  };
  const selectAllProviders = () => onChange({ ...plan, providers: [...ALL_PROVIDERS] });
  const setKey = (key) => (e) => onChange({ ...plan, [key]: e.target.value });
  const summaryPreview = formatDeviceSummary(
    Math.max(1, Math.round(Number(plan.maxMobiles) || 1)),
    Math.max(0, Math.round(Number(plan.maxTVs) || 0)),
  );

  return (
    <div className={`billing-plan-box ${!plan.enabled ? "plan-disabled" : ""}`}>
      <div className="billing-plan-head">
        <input
          type="text"
          className="pin-input billing-name-input"
          value={plan.name}
          onInput={setKey("name")}
          disabled={disabled}
          aria-label={`${tierId} plan name`}
        />
        <span className="plan-preview-pill">
          {summaryPreview} · {plan.providers.length} apps
        </span>
        {!plan.enabled && <span className="plan-hidden-pill">Hidden in App</span>}
        <label className="billing-check">
          <input
            type="checkbox"
            checked={plan.enabled}
            onChange={(e) => onChange({ ...plan, enabled: e.target.checked })}
            disabled={disabled}
          />
          <span>Active</span>
        </label>
        <label className="billing-check">
          <input
            type="checkbox"
            checked={plan.popular}
            onChange={(e) => onChange({ ...plan, popular: e.target.checked })}
            disabled={disabled}
          />
          <span>Recommended</span>
        </label>
        <button
          type="button"
          className="billing-mini-btn"
          onClick={selectAllProviders}
          disabled={disabled || plan.providers.length === ALL_PROVIDERS.length}
        >
          All 8
        </button>
      </div>

      <div className="billing-price-grid">
        <label className="pin-label">
          1 MO (₹)
          <input
            type="number"
            min="1"
            max="50000"
            className="pin-input"
            value={plan.price1m}
            onInput={setKey("price1m")}
            disabled={disabled}
          />
        </label>
        <label className="pin-label">
          6 MO (₹)
          <input
            type="number"
            min="1"
            max="50000"
            className="pin-input"
            value={plan.price6m}
            onInput={setKey("price6m")}
            disabled={disabled}
          />
        </label>
        <label className="pin-label">
          1 YR (₹)
          <input
            type="number"
            min="1"
            max="50000"
            className="pin-input"
            value={plan.price1y}
            onInput={setKey("price1y")}
            disabled={disabled}
          />
        </label>
      </div>

      <div className="billing-device-grid">
        <label className="pin-label">
          MOBILES
          <input
            type="number"
            min="1"
            max="10"
            className="pin-input"
            value={plan.maxMobiles}
            onInput={setKey("maxMobiles")}
            disabled={disabled}
          />
        </label>
        <label className="pin-label">
          TVS (0–5)
          <input
            type="number"
            min="0"
            max="5"
            className="pin-input"
            value={plan.maxTVs}
            onInput={setKey("maxTVs")}
            disabled={disabled}
          />
        </label>
      </div>

      <div className="billing-providers-grid">
        {ALL_PROVIDERS.map((provider) => {
          const active = plan.providers.includes(provider);
          return (
            <button
              key={provider}
              type="button"
              disabled={disabled}
              className={`billing-provider-chip ${active ? "active" : ""}`}
              onClick={() => toggleProvider(provider)}
            >
              {active ? "✓ " : ""}
              {PROVIDER_LABELS[provider] || provider}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BillingFormFields({
  form,
  setForm,
  busy,
  loading,
  idPrefix = "plans",
}) {
  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const setToggle = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.checked }));
  const setCycle = (id) => (nextCycle) =>
    setForm((prev) => ({ ...prev, cycles: { ...prev.cycles, [id]: nextCycle } }));
  const setPlan = (id) => (nextPlan) =>
    setForm((prev) => ({ ...prev, plans: { ...prev.plans, [id]: nextPlan } }));

  const disabled = busy || loading;

  return (
    <>
      <div className="plans-section-card">
        <h3 className="plans-section-title">UPI Gateway & Availability</h3>
        <div className="billing-device-grid">
          <label className="pin-label" htmlFor={`${idPrefix}-upi`}>
            RECEIVING UPI ID
            <input
              id={`${idPrefix}-upi`}
              type="text"
              className="pin-input"
              placeholder="yourname@okaxis"
              value={form.upiId}
              onInput={setField("upiId")}
              disabled={disabled}
            />
          </label>
          <label className="pin-label" htmlFor={`${idPrefix}-payee`}>
            PAYEE NAME
            <input
              id={`${idPrefix}-payee`}
              type="text"
              className="pin-input"
              placeholder="Meflix"
              value={form.payeeName}
              onInput={setField("payeeName")}
              disabled={disabled}
            />
          </label>
        </div>

        <div className="billing-toggles-box">
          <label className="billing-check">
            <input
              type="checkbox"
              checked={form.paymentsEnabled}
              onChange={setToggle("paymentsEnabled")}
              disabled={disabled}
            />
            <span>Accept New Payments</span>
          </label>
          <label className="billing-check">
            <input
              type="checkbox"
              checked={form.qrEnabled}
              onChange={setToggle("qrEnabled")}
              disabled={disabled}
            />
            <span>Show UPI QR</span>
          </label>
          <label className="billing-check">
            <input
              type="checkbox"
              checked={form.upiAppEnabled}
              onChange={setToggle("upiAppEnabled")}
              disabled={disabled}
            />
            <span>Open UPI App Button</span>
          </label>
          <label className="billing-check">
            <input
              type="checkbox"
              checked={form.utrRequired}
              onChange={setToggle("utrRequired")}
              disabled={disabled}
            />
            <span>Require UTR Input</span>
          </label>
        </div>

        {!form.paymentsEnabled && (
          <label className="pin-label" htmlFor={`${idPrefix}-paused-note`}>
            PAUSED PAYMENTS MESSAGE
            <input
              id={`${idPrefix}-paused-note`}
              type="text"
              className="pin-input"
              value={form.paymentsPausedNote}
              onInput={setField("paymentsPausedNote")}
              disabled={disabled}
            />
          </label>
        )}

        <div className="billing-device-grid">
          <label className="pin-label" htmlFor={`${idPrefix}-banner`}>
            LIVE BANNER ALERT (OPTIONAL)
            <input
              id={`${idPrefix}-banner`}
              type="text"
              className="pin-input"
              placeholder="Offer or maintenance notice"
              value={form.bannerAlert}
              onInput={setField("bannerAlert")}
              disabled={disabled}
            />
          </label>
          <label className="pin-label" htmlFor={`${idPrefix}-support-contact`}>
            SUPPORT CONTACT (OPTIONAL)
            <input
              id={`${idPrefix}-support-contact`}
              type="text"
              className="pin-input"
              placeholder="@telegram or help link"
              value={form.supportContact}
              onInput={setField("supportContact")}
              disabled={disabled}
            />
          </label>
        </div>
      </div>

      <div className="plans-section-card">
        <h3 className="plans-section-title">Durations (Active · Label · Days · Badge)</h3>
        <CycleEditorRow cycleId="1m" cycle={form.cycles["1m"]} onChange={setCycle("1m")} disabled={disabled} />
        <CycleEditorRow cycleId="6m" cycle={form.cycles["6m"]} onChange={setCycle("6m")} disabled={disabled} />
        <CycleEditorRow cycleId="1y" cycle={form.cycles["1y"]} onChange={setCycle("1y")} disabled={disabled} />
      </div>

      <div className="plans-section-card">
        <h3 className="plans-section-title">Subscription Tiers & OTT Apps</h3>
        <PlanEditorCard tierId="standard" plan={form.plans.standard} onChange={setPlan("standard")} disabled={disabled} />
        <PlanEditorCard tierId="premium" plan={form.plans.premium} onChange={setPlan("premium")} disabled={disabled} />
      </div>

      <div className="plans-section-card">
        <h3 className="plans-section-title">Paywall Copy & Policy Notices</h3>
        <label className="pin-label" htmlFor={`${idPrefix}-why`}>
          WHY PLAN-BASED SUBTITLE
          <input
            id={`${idPrefix}-why`}
            type="text"
            className="pin-input"
            value={form.whyNotice}
            onInput={setField("whyNotice")}
            disabled={disabled}
          />
        </label>
        <label className="pin-label" htmlFor={`${idPrefix}-fine`}>
          NON-REFUNDABLE / MISSING CONTENT NOTICE
          <input
            id={`${idPrefix}-fine`}
            type="text"
            className="pin-input"
            value={form.finePrint}
            onInput={setField("finePrint")}
            disabled={disabled}
          />
        </label>
        <label className="pin-label" htmlFor={`${idPrefix}-note`}>
          UPI CHECKOUT INSTRUCTION
          <input
            id={`${idPrefix}-note`}
            type="text"
            className="pin-input"
            value={form.supportNote}
            onInput={setField("supportNote")}
            disabled={disabled}
          />
        </label>
      </div>
    </>
  );
}
