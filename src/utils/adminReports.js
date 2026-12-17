import { cycleLabel, isBypassDevice, planMeta, statusOf } from '../../public/model.js';

function resolveAmount(d) {
  const explicit = Number(d?.planAmount);
  if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit);
  const tierId = d?.planTier === 'basic' ? 'standard' : d?.planTier || d?.requestedPlan;
  const meta = planMeta(tierId);
  if (!meta) return 0;
  const cycle = d?.billingCycle === '6m' || d?.billingCycle === '1y' ? d.billingCycle : '1m';
  return Number(meta.prices?.[cycle] ?? meta.priceInr ?? 0);
}

function resolveTierKey(d) {
  if (isBypassDevice(d)) return 'vip_bypass';
  const raw = d?.planTier || d?.requestedPlan || '';
  if (raw === 'basic' || raw === 'standard') return 'standard';
  if (raw === 'premium') return 'premium';
  return 'standard';
}

export function computeAdminReports(devices = [], clock = Date.now()) {
  let verifiedUtrCount = 0;
  let verifiedRevenueInr = 0;
  let pendingUtrCount = 0;
  let pendingUtrRevenueInr = 0;
  let invalidUtrCount = 0;
  let manualGrantCount = 0;

  let activeCount = 0;
  let pendingCount = 0;
  let expiredCount = 0;
  let pausedCount = 0;

  let mobileCount = 0;
  let tvCount = 0;
  let googleCount = 0;
  let emailCount = 0;

  const plans = {
    standard: { label: 'Standard', activeUsers: 0, utrUsers: 0, revenueInr: 0 },
    premium: { label: 'Premium', activeUsers: 0, utrUsers: 0, revenueInr: 0 },
    vip_bypass: { label: 'VIP', activeUsers: 0, utrUsers: 0, revenueInr: 0 },
  };

  const cycles = {
    '1m': { label: '1 Month', count: 0, revenueInr: 0 },
    '6m': { label: '6 Months', count: 0, revenueInr: 0 },
    '1y': { label: '1 Year', count: 0, revenueInr: 0 },
  };

  const transactions = [];

  for (const d of devices) {
    const st = statusOf(d, clock);
    if (st === 'approved') activeCount++;
    else if (st === 'pending') pendingCount++;
    else if (st === 'expired') expiredCount++;
    else if (st === 'rejected') pausedCount++;

    if (/tv|aft|fire/i.test(d?.platform || '')) tvCount++;
    else mobileCount++;

    if (d?.signInMethod === 'google') googleCount++;
    else if (d?.signInMethod === 'password') emailCount++;

    const tierKey = resolveTierKey(d);
    if (st === 'approved') {
      plans[tierKey].activeUsers++;
    }

    const isVerifiedUtr =
      d?.paymentStatus === 'verified' || Boolean(d?.verifiedUtr);
    const isSubmittedUtr =
      !isVerifiedUtr && d?.paymentStatus === 'submitted' && Boolean(d?.utr);
    const isInvalidUtr = d?.paymentStatus === 'invalid_utr';

    const amount = tierKey === 'vip_bypass' ? 0 : resolveAmount(d);
    const cycleKey =
      d?.billingCycle === '6m' || d?.billingCycle === '1y' ? d.billingCycle : '1m';

    if (isVerifiedUtr) {
      verifiedUtrCount++;
      verifiedRevenueInr += amount;
      plans[tierKey].utrUsers++;
      plans[tierKey].revenueInr += amount;
      cycles[cycleKey].count++;
      cycles[cycleKey].revenueInr += amount;
      transactions.push({
        deviceId: d.deviceId,
        name: d.name || 'Member',
        email: d.email || '',
        planLabel: plans[tierKey].label,
        cycleLabel: cycleLabel(cycleKey),
        amount,
        utr: d.verifiedUtr || d.utr || '',
        status: 'Active · Paid',
        timestamp: d.paymentVerifiedAt || d.approvedAt || d.requestedAt || 0,
      });
    } else if (isSubmittedUtr) {
      pendingUtrCount++;
      pendingUtrRevenueInr += amount;
      transactions.push({
        deviceId: d.deviceId,
        name: d.name || 'Member',
        email: d.email || '',
        planLabel: plans[tierKey].label,
        cycleLabel: cycleLabel(cycleKey),
        amount,
        utr: d.utr,
        status: 'Pending Verification',
        timestamp: d.paymentSubmittedAt || d.requestedAt || 0,
      });
    } else {
      if (isInvalidUtr) invalidUtrCount++;
      if (st === 'approved') manualGrantCount++;
    }
  }

  transactions.sort((a, b) => b.timestamp - a.timestamp);

  return {
    totalUsers: devices.length,
    verifiedUtrCount,
    verifiedRevenueInr,
    pendingUtrCount,
    pendingUtrRevenueInr,
    invalidUtrCount,
    manualGrantCount,
    activeCount,
    pendingCount,
    expiredCount,
    pausedCount,
    mobileCount,
    tvCount,
    googleCount,
    emailCount,
    plans,
    cycles,
    transactions,
  };
}
