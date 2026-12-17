export const BILLING_CYCLES = {
  '1m': { id: '1m', label: '1 Month', days: 30 },
  '6m': { id: '6m', label: '6 Months', days: 180 },
  '1y': { id: '1y', label: '1 Year', days: 365 },
};

export const ALL_PROVIDERS = [
  'netflix',
  'prime',
  'live-tv',
  'hotstar',
  'sony',
  'zee5',
  'apple',
  'shemaroo',
];

export const PROVIDER_LABELS = {
  netflix: 'Meflix',
  prime: 'Me Prime',
  'live-tv': 'Live TV',
  hotstar: 'Me Star',
  sony: 'Me Liv',
  zee5: 'Me Five',
  apple: 'Pinaple TV',
  shemaroo: 'Me Maroo',
};

export function formatDeviceSummary(maxMobiles = 1, maxTVs = 1) {
  const m = Math.max(0, Math.round(Number(maxMobiles) || 0));
  const t = Math.max(0, Math.round(Number(maxTVs) || 0));
  const mText = `${m} Mobile${m === 1 ? '' : 's'}`;
  if (t <= 0) return mText;
  const tText = `${t} TV${t === 1 ? '' : 's'}`;
  return `${mText} + ${tText}`;
}

export const SUBSCRIPTION_PLANS = {
  basic: {
    id: 'basic',
    name: 'Standard',
    prices: { '1m': 49, '6m': 229, '1y': 379 },
    priceInr: 49,
    days: 30,
    tvAllowed: true,
    maxMobiles: 1,
    maxTVs: 1,
    maxDevices: 2,
    providers: ['netflix', 'prime', 'live-tv'],
    deviceSummary: '1 Mobile + 1 TV',
    badge: 'Standard',
    summary: 'Meflix, Me Prime, Live TV · 1 Mobile + 1 TV',
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    prices: { '1m': 49, '6m': 229, '1y': 379 },
    priceInr: 49,
    days: 30,
    tvAllowed: true,
    maxMobiles: 1,
    maxTVs: 1,
    maxDevices: 2,
    providers: ['netflix', 'prime', 'live-tv'],
    deviceSummary: '1 Mobile + 1 TV',
    badge: 'Standard',
    summary: 'Meflix, Me Prime, Live TV · 1 Mobile + 1 TV',
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    prices: { '1m': 69, '6m': 319, '1y': 499 },
    priceInr: 69,
    days: 30,
    tvAllowed: true,
    maxMobiles: 2,
    maxTVs: 2,
    maxDevices: 4,
    providers: ALL_PROVIDERS,
    deviceSummary: '2 Mobiles + 2 TVs',
    badge: 'Premium',
    summary: 'All Providers · 2 Mobiles + 2 TVs',
  },
  vip_bypass: {
    id: 'vip_bypass',
    name: 'VIP Bypass Pass',
    prices: { '1m': 0, '6m': 0, '1y': 0 },
    priceInr: 0,
    days: null,
    tvAllowed: true,
    maxMobiles: null,
    maxTVs: null,
    maxDevices: null,
    providers: ALL_PROVIDERS,
    deviceSummary: 'All Devices (Mobile + TV)',
    isBypass: true,
    badge: 'VIP Bypass',
    summary: 'Admin-only · All Providers · All Devices',
  },
};

export function planMeta(planTier) {
  return SUBSCRIPTION_PLANS[planTier] || null;
}

export function cycleDays(cycleId) {
  return BILLING_CYCLES[cycleId]?.days || 30;
}

export function cycleLabel(cycleId) {
  return BILLING_CYCLES[cycleId]?.label || '1 Month';
}

export function isBypassDevice(device) {
  return Boolean(device && (device.planTier === 'vip_bypass' || device.bypassPass === true));
}

export function hasPendingPayment(device) {
  return Boolean(device && device.paymentStatus === 'submitted' && device.utr);
}

export function statusOf(device, now = Date.now()) {
  if (device.status === 'approved' && device.expiresAt && device.expiresAt <= now) return 'expired';
  return ['approved', 'pending', 'rejected'].includes(device.status) ? device.status : 'pending';
}

export function filteredDevices(devices, filter, query, now = Date.now()) {
  const term = query.trim().toLocaleLowerCase();
  return devices
    .filter((d) => {
      const st = statusOf(d, now);
      const matchesFilter =
        filter === 'all' ||
        (filter === 'watching'
          ? st === 'approved' && d.isWatching && now - (d.lastActiveAt || 0) < 300000
          : filter === 'pending'
            ? st === 'pending' || hasPendingPayment(d)
            : filter === 'vip'
              ? st === 'approved' && isBypassDevice(d)
              : filter === 'paid'
                ? st === 'approved' &&
                  !isBypassDevice(d) &&
                  ['basic', 'standard', 'premium'].includes(d.planTier)
                : st === filter);
      return (
        matchesFilter &&
        (!term ||
          [
            d.name,
            d.email,
            d.deviceId,
            d.platform,
            d.note,
            d.legacyDeviceId,
            d.currentTitle,
            d.currentEpisode,
            d.signInMethod,
            d.planTier,
            d.requestedPlan,
            d.billingCycle,
            d.utr,
          ].some((value) => String(value || '').toLocaleLowerCase().includes(term)))
      );
    })
    .sort((a, b) => {
      const aPri = a.paymentStatus === 'submitted' && a.utr ? 2 : a.status === 'pending' ? 1 : 0;
      const bPri = b.paymentStatus === 'submitted' && b.utr ? 2 : b.status === 'pending' ? 1 : 0;
      if (bPri !== aPri) return bPri - aPri;
      return (b.paymentSubmittedAt || b.requestedAt || 0) - (a.paymentSubmittedAt || a.requestedAt || 0);
    });
}

export function approvalPatch(mode, days, now = Date.now(), options = null) {
  if (mode !== 'permanent' && mode !== 'scheduled') throw Error('Choose an access mode.');
  if (mode === 'scheduled' && (!Number.isInteger(days) || days < 1 || days > 3650))
    throw Error('Duration must be 1–3650 days.');
  const base = {
    status: 'approved',
    approvedAt: now,
    revokedAt: null,
    accessMode: mode,
    expiresAt: mode === 'permanent' ? null : now + days * 86400000,
  };
  if (!options || !options.planTier) return base;
  const plan = planMeta(options.planTier);
  if (!plan) throw Error('Choose a valid plan tier.');
  const cycle = options.billingCycle && BILLING_CYCLES[options.billingCycle] ? options.billingCycle : undefined;
  return {
    ...base,
    planTier: plan.id,
    planName: plan.name,
    bypassPass: Boolean(plan.isBypass),
    tvAllowed: Boolean(plan.tvAllowed),
    allowedProviders: plan.providers,
    maxMobiles: plan.maxMobiles,
    maxTVs: plan.maxTVs,
    maxDevices: plan.maxDevices,
    deviceSummary: plan.deviceSummary,
    ...(cycle ? { billingCycle: cycle } : {}),
    planAmount: options.priceInr ?? (cycle ? plan.prices[cycle] : plan.priceInr),
    paymentStatus: plan.isBypass ? 'bypass' : options.verifiedUtr ? 'verified' : 'paid_manual',
    ...(options.verifiedUtr ? { verifiedUtr: options.verifiedUtr, paymentVerifiedAt: now } : {}),
  };
}

export function relativeTime(value, now = Date.now()) {
  if (!value) return 'Not recorded';
  const seconds = Math.max(0, Math.floor((now - value) / 1000));
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
