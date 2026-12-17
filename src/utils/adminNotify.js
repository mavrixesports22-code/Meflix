const NOTIFY_STORAGE_KEY = 'meflix_admin_notify_enabled_v1';

export function readNotifyPreference() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(NOTIFY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveNotifyPreference(enabled) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(NOTIFY_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true,
  );
}

export function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
}

export function registerAdminServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('/sw.js').catch(() => null);
}

export function detectNewAdminAlerts(devices, seenRequests, seenPayments, seeded) {
  if (!seeded) {
    for (const d of devices) {
      if (d?.deviceId) seenRequests.add(d.deviceId);
      if (d?.paymentStatus === 'submitted' && d?.utr) {
        seenPayments.add(`${d.deviceId}:${d.utr}:${d.paymentSubmittedAt || ''}`);
      }
    }
    return [];
  }

  const alerts = [];
  for (const d of devices) {
    if (!d?.deviceId) continue;
    const isSubmittedUtr = d.paymentStatus === 'submitted' && Boolean(d.utr);
    if (isSubmittedUtr) {
      const payKey = `${d.deviceId}:${d.utr}:${d.paymentSubmittedAt || ''}`;
      if (!seenPayments.has(payKey)) {
        seenPayments.add(payKey);
        seenRequests.add(d.deviceId);
        const planLabel = d.requestedPlan === 'premium' ? 'Premium' : 'Standard';
        alerts.push({
          key: `pay:${payKey}`,
          kind: 'payment',
          title: 'New Plan Purchase (UTR)',
          body: `${d.name || d.email || 'Member'} · ${planLabel}${d.planAmount ? ` ₹${d.planAmount}` : ''} · UTR ${d.utr}`,
          deviceId: d.deviceId,
        });
      }
      continue;
    }

    if (d.status === 'pending' && !seenRequests.has(d.deviceId)) {
      seenRequests.add(d.deviceId);
      alerts.push({
        key: `req:${d.deviceId}`,
        kind: 'request',
        title: 'New Approval Request',
        body: `${d.name || d.email || d.deviceId} (${d.platform || 'App'})`,
        deviceId: d.deviceId,
      });
    } else {
      seenRequests.add(d.deviceId);
    }
  }
  return alerts;
}

export function playNotifyChime() {
  try {
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => { void ctx.close?.().catch?.(() => {}); }, 350);
  } catch {
    // Ignore autoplay restriction
  }
}

export async function requestAdminNotifications() {
  await registerAdminServiceWorker();
  if (typeof Notification === 'undefined') {
    if (isIosDevice() && !isStandalonePwa()) {
      return {
        enabled: false,
        permission: 'unsupported',
        message: 'On iPhone: tap Share → Add to Home Screen, then open the app to enable alerts.',
      };
    }
    return { enabled: false, permission: 'unsupported', message: 'Notifications are not supported here.' };
  }
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') {
    saveNotifyPreference(false);
    return {
      enabled: false,
      permission: perm,
      message: perm === 'denied' ? 'Notifications blocked in browser/iOS Settings.' : 'Notification permission dismissed.',
    };
  }
  saveNotifyPreference(true);
  return { enabled: true, permission: 'granted', message: 'Alerts enabled for new requests & plan buys.' };
}

export async function dispatchAdminNotification(alert) {
  playNotifyChime();
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const options = {
    body: alert.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: alert.key,
    renotify: false,
  };
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(alert.title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification
  }
  try {
    new Notification(alert.title, options);
    return true;
  } catch {
    return false;
  }
}
