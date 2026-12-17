import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { adminApi, verifyAdminSession } from "./adminApi.js";
import { LockScreen } from "./components/LockScreen.jsx";
import { TopBar } from "./components/TopBar.jsx";
import { StatsRow } from "./components/StatsRow.jsx";
import { BottomNavBar, StatusFilterChips } from "./components/NavTabs.jsx";
import { SearchIcon } from "./components/Icons.jsx";
import { DeviceCard } from "./components/DeviceCard.jsx";
import { UserDetailScreen } from "./components/UserDetailScreen.jsx";
import { SecurityPinTab } from "./components/SecurityPinTab.jsx";
import { ReleaseModal } from "./components/ReleaseModal.jsx";
import { BillingModal } from "./components/BillingModal.jsx";
import { PlansTab } from "./components/PlansTab.jsx";
import { ReportsTab } from "./components/ReportsTab.jsx";
import { HistoryTab } from "./components/HistoryTab.jsx";
import { SupportTab } from "./components/SupportTab.jsx";
import { ConfirmModal } from "./components/ConfirmModal.jsx";
import {
  detectNewAdminAlerts,
  dispatchAdminNotification,
  registerAdminServiceWorker,
  requestAdminNotifications,
} from "./utils/adminNotify.js";
import {
  filteredDevices,
  approvalPatch,
  relativeTime,
  csvCell,
  statusOf,
  hasPendingPayment,
  isBypassDevice,
  planMeta,
  cycleDays,
  cycleLabel,
} from "../public/model.js";

export const isStreaming = (d) =>
  Boolean(
    d.status === "approved" &&
      (!d.expiresAt || d.expiresAt > Date.now()) &&
      d.isWatching &&
      d.lastActiveAt &&
      Date.now() - d.lastActiveAt < 300000,
  );

export function getFullExpirationDetails(d, now = Date.now()) {
  if (d.paymentStatus === "submitted" && d.utr && d.status !== "approved") {
    return {
      badge: "UTR Submitted",
      cls: "pending",
      badgeColor: "#FFA726",
      detail: `${planMeta(d.requestedPlan)?.name || d.requestedPlan || "Paid"} · UTR ${d.utr}`,
    };
  }
  if (d.status === "pending") {
    return {
      badge: "Pending",
      cls: "pending",
      badgeColor: "#FFA726",
      detail: "Awaiting approval",
    };
  }
  if (d.status === "rejected") {
    return {
      badge: "Paused",
      cls: "rejected",
      badgeColor: "#E50914",
      detail: d.revokedAt
        ? `Paused ${new Date(d.revokedAt).toLocaleDateString()}`
        : "Access disabled",
    };
  }
  if (!d.expiresAt) {
    return {
      badge: "Approved",
      cls: "approved",
      badgeColor: "#46D369",
      detail: "No expiry",
    };
  }
  const diff = d.expiresAt - now;
  const formattedEnd = new Date(d.expiresAt).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  if (diff <= 0) {
    return {
      badge: "Expired",
      cls: "expired",
      badgeColor: "#E50914",
      detail: `Ended ${formattedEnd}`,
    };
  }
  const totalHours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const days = Math.floor(totalHours / 24);
  const remainHours = totalHours % 24;
  const remainingText =
    days >= 1
      ? `${days}d ${remainHours}h left`
      : `${totalHours}h ${mins}m left`;
  return {
    badge: "Approved",
    cls: "approved",
    badgeColor: "#46D369",
    detail: `${remainingText} · Until ${formattedEnd}`,
  };
}

export function AdminApp({ firebase: providedFirebase, loadFirebase }) {
  const [client, setClient] = useState(providedFirebase || null);
  const {
    auth,
    db,
    doc,
    getDocFromServer,
    collection,
    onSnapshot,
    updateDoc,
    setDoc,
    deleteDoc,
    onAuthStateChanged,
    signOut,
  } = client || {};
  const ensureClient = useCallback(async () => {
    if (client) return client;
    const ready = await loadFirebase();
    setClient(ready);
    return ready;
  }, [client, loadFirebase]);
  useEffect(() => {
    if (providedFirebase || !loadFirebase) return;
    let active = true;
    void loadFirebase()
      .then((ready) => {
        if (active) setClient(ready);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [providedFirebase, loadFirebase]);
  const signingIn = useRef(false);
  const authGeneration = useRef(0);
  const [authorized, setAuthorized] = useState(false);
  const [lockNotice, setLockNotice] = useState("");
  const [clock, setClock] = useState(Date.now());
  const [refreshAttempt, setRefreshAttempt] = useState(0);
  const [releasesOpen, setReleasesOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [liveBilling, setLiveBilling] = useState(null);
  const toastTimer = useRef();
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => {
    if (!authorized) return;
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [authorized]);
  const [devices, setDevices] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [activeTicketId, setActiveTicketId] = useState("");
  const [supportMessages, setSupportMessages] = useState([]);
  const [syncState, setSyncState] = useState("loading");
  const [tvSessions, setTVSessions] = useState([]);
  const [tvState, setTVState] = useState("idle");
  const [tvError, setTVError] = useState("");
  const tvGeneration = useRef(0);
  const [currentTab, setCurrentTab] = useState("all");
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState(null);

  // Tab / filter navigation
  const seenRequestIdsRef = useRef(new Set());
  const seenPaymentKeysRef = useRef(new Set());
  const notifySeededRef = useRef(false);
  const [confirmModalData, setConfirmModalData] = useState(null);

  useEffect(() => {
    void registerAdminServiceWorker();
    if (typeof window === "undefined" || typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      const askOnce = () => {
        void requestAdminNotifications();
      };
      window.addEventListener("pointerdown", askOnce, { once: true, passive: true });
      return () => window.removeEventListener("pointerdown", askOnce);
    }
  }, []);

  const closeConfirm = useCallback(() => setConfirmModalData(null), []);
  const handleSelectNavTab = useCallback((tab) => {
    setSelectedDeviceId("");
    setCurrentTab(tab);
  }, []);
  const showToast = useCallback((msg) => {
    clearTimeout(toastTimer.current);
    setToastMessage(msg);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const handleUnlock = useCallback(
    async (token, signal) => {
      const generation = ++authGeneration.current;
      const check = () => {
        if (signal?.aborted || generation !== authGeneration.current)
          throw new Error("Sign-in timed out. Please try again.");
      };
      signingIn.current = true;
      let ready;
      try {
        ready = await ensureClient();
        check();
        await ready.signInWithCustomToken(ready.auth, token);
        check();
        await verifyAdminSession(ready.auth, undefined, signal);
        check();
        if (ready.auth.currentUser?.uid !== "meflix-admin-console")
          throw new Error("Console session changed. Enter your PIN again.");
        setAuthorized(true);
      } catch (error) {
        if (ready && generation === authGeneration.current)
          void ready.signOut(ready.auth).catch(() => {});
        throw error;
      } finally {
        if (generation === authGeneration.current) signingIn.current = false;
      }
    },
    [ensureClient],
  );

  const handleLock = useCallback(
    (msg) => {
      authGeneration.current++;
      signingIn.current = false;
      if (auth && signOut) void signOut(auth).catch(() => {});
      setAuthorized(false);
      setLockNotice(msg || "");
      setDevices([]);
      setTVSessions([]);
      tvGeneration.current++;
      setTVError("");
      setConfirmModalData(null);
      setReleasesOpen(false);
      setBillingOpen(false);
    },
    [auth, signOut],
  );

  useEffect(() => {
    if (!onAuthStateChanged || !auth) return;
    let active = true,
      generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const attempt = ++generation;
      if (signingIn.current) return;
      if (!user) {
        if (active) { setAuthorized(false); setDevices([]); setTVSessions([]); tvGeneration.current++; }
        return;
      }
      try {
        await verifyAdminSession(auth);
      } catch {
        if (active && attempt === generation) { setAuthorized(false); setDevices([]); setTVSessions([]); tvGeneration.current++; }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, onAuthStateChanged]);

  // Lock console whenever the tab/app is hidden (disabled on localhost dev)
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    if (["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return;
    const handleVisibilityChange = () => {
      if (authorized && document.visibilityState === "hidden") {
        handleLock("Console locked.");
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [authorized, handleLock]);

  // Auto-lock on 5 minutes of inactivity (disabled on localhost dev)
  useEffect(() => {
    if (!authorized || typeof window === "undefined") return;
    if (["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return;
    let timer;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        handleLock("Session timed out. Enter your PIN.");
      }, 5 * 60 * 1000);
    };
    const events = ["mousedown", "keydown", "touchstart", "pointerdown"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [authorized, handleLock]);

  // Real-time Firestore sync on mount
  useEffect(() => {
    if (!authorized) return;
    setSyncState("loading");
    let unsubDevices = null;

    try {
      if (
        typeof onSnapshot === "function" &&
        typeof collection === "function" &&
        db
      ) {
        unsubDevices = onSnapshot(
          collection(db, "device_requests"),
          { includeMetadataChanges: true },
          (snapshot) => {
            if (snapshot && snapshot.docs) {
              const list = snapshot.docs.map((d) => ({
                ...(typeof d.data === "function" ? d.data() : d.data),
                deviceId: d.id,
              }));
              const alerts = detectNewAdminAlerts(
                list,
                seenRequestIdsRef.current,
                seenPaymentKeysRef.current,
                notifySeededRef.current,
              );
              notifySeededRef.current = true;
              if (alerts.length) {
                showToast(`${alerts[0].title}: ${alerts[0].body}`);
                alerts.forEach((alert) => void dispatchAdminNotification(alert));
              }
              setDevices(list);
              setSyncState(snapshot.metadata?.fromCache ? "offline" : "ready");
            }
          },
          (error) => {
            if (
              error.code === "permission-denied" ||
              error.code === "unauthenticated"
            )
              handleLock("Enter your admin PIN again.");
            else setSyncState("offline");
          },
        );
      }
    } catch {
      setSyncState("offline");
    }

    return () => {
      if (typeof unsubDevices === "function") unsubDevices();
    };
  }, [authorized, db, collection, onSnapshot, handleLock, refreshAttempt]);

  useEffect(() => {
    if (!authorized || !db || typeof onSnapshot !== "function" || typeof collection !== "function") {
      return;
    }
    let unsubTickets = null;
    try {
      unsubTickets = onSnapshot(
        collection(db, "support_tickets"),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot && snapshot.docs) {
            const list = snapshot.docs
              .map((d) => ({
                ...(typeof d.data === "function" ? d.data() : d.data),
                ticketId: d.id,
              }))
              .filter((t) => typeof t.subject === "string" && typeof t.category === "string");
            setSupportTickets(list);
          }
        },
        () => {},
      );
    } catch {}
    return () => {
      if (typeof unsubTickets === "function") unsubTickets();
    };
  }, [authorized, db, collection, onSnapshot, refreshAttempt]);

  useEffect(() => {
    if (!authorized || !activeTicketId || !db || typeof onSnapshot !== "function" || typeof collection !== "function") {
      setSupportMessages([]);
      return;
    }
    let unsubMessages = null;
    try {
      unsubMessages = onSnapshot(
        collection(db, "support_tickets", activeTicketId, "messages"),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot && snapshot.docs) {
            const list = snapshot.docs
              .map((d) => ({
                ...(typeof d.data === "function" ? d.data() : d.data),
                id: d.id,
              }))
              .filter((m) => typeof m.text === "string")
              .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
            setSupportMessages(list);
          }
        },
        () => {},
      );
    } catch {}
    return () => {
      if (typeof unsubMessages === "function") unsubMessages();
    };
  }, [authorized, activeTicketId, db, collection, onSnapshot]);

  const applyDevicePatch = useCallback(
    async (deviceId, patch) => {
      await updateDoc(doc(db, "device_requests", deviceId), patch);
      setDevices((prev) =>
        prev.map((d) => (d.deviceId === deviceId ? { ...d, ...patch } : d)),
      );
    },
    [db, doc, updateDoc],
  );

  // Quick Verify UTR (matching requested 1m/3m/6m cycle) or Standard 1-month Approve
  const handleQuickApprove = useCallback(
    async (deviceId) => {
      const target = devices.find((d) => d.deviceId === deviceId);
      const pendingPay = target && hasPendingPayment(target);
      const planTier =
        pendingPay && planMeta(target.requestedPlan)
          ? target.requestedPlan
          : planMeta(target?.planTier) && !isBypassDevice(target)
            ? target.planTier
            : "standard";
      const cycle = target?.billingCycle || "1m";
      const remoteDays = Number(liveBilling?.cycles?.[cycle]?.days);
      const days = Number.isFinite(remoteDays) && remoteDays > 0 ? Math.round(remoteDays) : cycleDays(cycle);
      const patch = approvalPatch("scheduled", days, Date.now(), {
        planTier,
        billingCycle: cycle,
        ...(pendingPay ? { verifiedUtr: target.utr, priceInr: target.planAmount } : {}),
      });
      await applyDevicePatch(deviceId, patch);
      const tierName = liveBilling?.plans?.[planTier]?.name || planMeta(planTier)?.name || "Plan";
      const spanText = liveBilling?.cycles?.[cycle]?.label || cycleLabel(cycle);
      showToast(
        pendingPay
          ? `UTR verified · ${tierName} active (${spanText}).`
          : `${tierName} activated (${spanText}).`,
      );
    },
    [devices, applyDevicePatch, showToast, liveBilling],
  );

  const handleGrantBypass = useCallback(
    async (deviceId) => {
      const patch = approvalPatch("permanent", undefined, Date.now(), { planTier: "premium" });
      await applyDevicePatch(deviceId, patch);
      showToast("Premium access granted (No Expiry).");
    },
    [applyDevicePatch, showToast],
  );

  const handleRejectPayment = useCallback(
    async (deviceId) => {
      await applyDevicePatch(deviceId, { paymentStatus: "invalid_utr" });
      showToast("UTR marked invalid. User can resubmit.");
    },
    [applyDevicePatch, showToast],
  );

  // Revoke Access
  const handleRevoke = useCallback(
    (deviceId) => {
      setConfirmModalData({
        title: "Pause Device Access",
        message:
          "Are you sure you want to pause/reject access for this device? It can be reactivated anytime.",
        onConfirm: async () => {
          await applyDevicePatch(deviceId, {
            status: "rejected",
            revokedAt: Date.now(),
          });
          setConfirmModalData(null);
          showToast("Device access paused.");
        },
      });
      const confirmEl = document.getElementById("confirm");
      if (confirmEl) confirmEl.open = true;
    },
    [applyDevicePatch, showToast],
  );

  // Delete Device Record
  const handleSaveNote = useCallback(
    async (deviceId, note) => {
      await applyDevicePatch(deviceId, { note });
      showToast("Note saved.");
    },
    [applyDevicePatch, showToast],
  );

  const selectedDetailDevice = useMemo(
    () => (selectedDeviceId ? devices.find((d) => d.deviceId === selectedDeviceId) || null : null),
    [devices, selectedDeviceId],
  );

  const handleDelete = useCallback(
    (deviceId) => {
      setConfirmModalData({
        title: "Delete Device Record",
        message:
          "Are you sure you want to delete this device registration? If the user opens the app again, a new request will appear.",
        onConfirm: async () => {
          await deleteDoc(doc(db, "device_requests", deviceId));
          setDevices((prev) => prev.filter((d) => d.deviceId !== deviceId));
          setConfirmModalData(null);
          showToast("Device registration deleted.");
        },
      });
      const confirmEl = document.getElementById("confirm");
      if (confirmEl) confirmEl.open = true;
    },
    [db, doc, deleteDoc, showToast],
  );

  // PIN changes are verified by the same server that issued the admin session.
  const handleUpdatePin = async (currentPin, newPin) => {
    await adminApi("pin", { currentPin, newPin }, auth);
    showToast("PIN successfully changed.");
    handleLock("PIN changed. Unlock using your new PIN.");
  };

  const closeReleases = useCallback(() => setReleasesOpen(false), []);
  const closeBilling = useCallback(() => setBillingOpen(false), []);
  const loadBilling = useCallback(async () => {
    const snap = await getDocFromServer(doc(db, "app_config", "billing"));
    const data = snap.exists() ? snap.data() : {};
    if (snap.exists()) setLiveBilling(data);
    return data;
  }, [db, doc, getDocFromServer]);
  useEffect(() => {
    if (!authorized) return;
    void loadBilling().catch(() => {});
  }, [authorized, loadBilling]);
  const saveBilling = useCallback(
    async (config) => {
      await setDoc(doc(db, "app_config", "billing"), config, { merge: true });
      setLiveBilling(config);
      showToast("UPI & plan pricing saved.");
    },
    [db, doc, setDoc, showToast],
  );
  const loadRelease = useCallback(
    async (platform) => {
      const snap = await getDocFromServer(
        doc(db, "app_config", `version_${platform}`),
      );
      return snap.exists() ? snap.data() : {};
    },
    [db, doc, getDocFromServer],
  );
  const publishRelease = useCallback(
    async (config) => {
      await setDoc(
        doc(db, "app_config", `version_${config.platform}`),
        config,
        { merge: true },
      );
      showToast("Release settings published.");
    },
    [db, doc, setDoc, showToast],
  );

  // Export CSV
  const handleExport = () => {
    const rows = [
      [
        "Name",
        "Device ID",
        "Platform",
        "Plan",
        "UTR",
        "Status",
        "Expiry",
        "Last Active",
      ],
      ...filteredRows.map((d) => [
        d.name || "",
        d.deviceId,
        d.platform || "",
        d.planTier || (d.bypassPass ? "vip_bypass" : d.requestedPlan || ""),
        d.verifiedUtr || d.utr || "",
        statusOf(d, clock),
        d.expiresAt ? new Date(d.expiresAt).toISOString() : "Lifetime VIP",
        d.lastActiveAt ? new Date(d.lastActiveAt).toISOString() : "",
      ]),
    ];
    const csvContent = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `meflix-devices-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Devices exported to CSV.");
  };

  const isDeviceView = [
    "all",
    "watching",
    "pending",
    "approved",
    "paid",
    "vip",
    "expired",
    "rejected",
  ].includes(currentTab);

  // Filtered rows for currently active tab
  const filteredRows = useMemo(() => {
    return filteredDevices(devices, isDeviceView ? currentTab : "all", searchQuery);
  }, [devices, isDeviceView, currentTab, searchQuery, clock]);

  const expirationById = useMemo(
    () =>
      new Map(
        devices.map((device) => [
          device.deviceId,
          getFullExpirationDetails(device, clock),
        ]),
      ),
    [devices, clock],
  );

  const streamingCount = useMemo(() => {
    return devices.filter(isStreaming).length;
  }, [devices, clock]);

  const { tvCount, mobileCount, otherCount, tvPct, mobilePct, otherPct } =
    useMemo(() => {
      const tv = devices.filter((d) =>
        /tv|aft|fire/i.test(d.platform || ""),
      ).length;
      const mobile = devices.filter((d) =>
        /android|ios|mobile|phone/i.test(d.platform || ""),
      ).length;
      const other = Math.max(0, devices.length - tv - mobile);
      const total = devices.length;
      const tPct = total ? Math.round((tv / total) * 100) : 0;
      const mPct = total ? Math.round((mobile / total) * 100) : 0;
      const oPct = total ? Math.max(0, 100 - tPct - mPct) : 0;
      return {
        tvCount: tv,
        mobileCount: mobile,
        otherCount: other,
        tvPct: tPct,
        mobilePct: mPct,
        otherPct: oPct,
      };
    }, [devices]);

  const refreshTVs = useCallback(async () => {
    if (!authorized) return;
    const generation = ++tvGeneration.current;
    setTVState("loading");
    setTVError("");
    try {
      const result = await adminApi("tv-sessions", null, auth);
      if (generation === tvGeneration.current) {
        setTVSessions(result.sessions || []);
        setTVState("ready");
      }
    } catch (error) {
      if (generation === tvGeneration.current) {
        setTVError(error.message);
        setTVState("error");
      }
    }
  }, [authorized, auth]);
  useEffect(() => {
    if (!authorized) return;
    void refreshTVs();
    const timer = setInterval(() => void refreshTVs(), 30000);
    return () => {
      tvGeneration.current++;
      clearInterval(timer);
    };
  }, [authorized, refreshTVs, refreshAttempt]);
  const handleUnpairTV = (session) =>
    setConfirmModalData({
      title: "Unpair TV",
      message: `Sign out ${session.deviceName}? The phone login and access approval will stay unchanged.`,
      onConfirm: async () => {
        await adminApi(
          "unpair-tv",
          { accountUid: session.accountUid, sessionId: session.sessionId },
          auth,
        );
        await refreshTVs();
        setConfirmModalData(null);
        showToast("TV unpaired.");
      },
    });
  const handleSelectTicket = useCallback(
    (ticketId) => {
      setActiveTicketId(ticketId);
      if (!ticketId || !db || !updateDoc || !doc) return;
      const ticket = supportTickets.find((t) => t.ticketId === ticketId);
      if (ticket?.unreadForAdmin) {
        void updateDoc(doc(db, "support_tickets", ticketId), { unreadForAdmin: false }).catch(() => {});
      }
    },
    [supportTickets, db, doc, updateDoc],
  );

  const handleSendSupportReply = useCallback(
    async (ticketId, text) => {
      const now = Date.now();
      const msgId = `adm-${now}-${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, "support_tickets", ticketId, "messages", msgId), {
        senderRole: "admin",
        senderName: "Admin Support",
        text,
        createdAt: now,
      });
      const existing = supportTickets.find((t) => t.ticketId === ticketId);
      await updateDoc(doc(db, "support_tickets", ticketId), {
        status: existing?.status === "resolved" ? "resolved" : "in_progress",
        lastMessage: text,
        lastSender: "admin",
        unreadForAdmin: false,
        unreadForUser: true,
        updatedAt: now,
      });
      showToast("Reply sent.");
    },
    [db, doc, setDoc, updateDoc, supportTickets, showToast],
  );

  const handleSetSupportStatus = useCallback(
    async (ticketId, status) => {
      await updateDoc(doc(db, "support_tickets", ticketId), {
        status,
        unreadForAdmin: false,
        updatedAt: Date.now(),
      });
      showToast(status === "resolved" ? "Ticket marked resolved." : "Ticket reopened.");
    },
    [db, doc, updateDoc, showToast],
  );

  const handleDeleteSupportTicket = useCallback(
    (ticket) => {
      setConfirmModalData({
        title: "Delete Support Ticket",
        message: `Delete "${ticket.subject}" from ${ticket.userName || "user"}?`,
        onConfirm: async () => {
          await deleteDoc(doc(db, "support_tickets", ticket.ticketId));
          if (activeTicketId === ticket.ticketId) setActiveTicketId("");
          setConfirmModalData(null);
          showToast("Ticket deleted.");
        },
      });
      const confirmEl = document.getElementById("confirm");
      if (confirmEl) confirmEl.open = true;
    },
    [db, doc, deleteDoc, activeTicketId, showToast],
  );

  const handleInspectSupportUser = useCallback(
    (ownerUid) => {
      const found = devices.find((d) => d.deviceId === ownerUid || d.ownerUid === ownerUid);
      if (!found) {
        showToast("User device record not found in fleet.");
        return;
      }
      setSearchQuery(found.email || found.name || found.deviceId);
      setCurrentTab("all");
    },
    [devices, showToast],
  );

  const handleChangePlan = useCallback(
    async (deviceId, planTier, span = "1m") => {
      const target = devices.find((d) => d.deviceId === deviceId);
      const pendingPay = target && hasPendingPayment(target);
      const isPerm = planTier === "vip_bypass" || span === "perm";
      let days = 30;
      let cycle;
      if (!isPerm) {
        if (span === "7d") {
          days = 7;
        } else {
          cycle = span === "6m" || span === "1y" ? span : "1m";
          const remoteDays = Number(liveBilling?.cycles?.[cycle]?.days);
          days =
            Number.isFinite(remoteDays) && remoteDays > 0
              ? Math.round(remoteDays)
              : cycleDays(cycle);
        }
      }
      const patch = approvalPatch(isPerm ? "permanent" : "scheduled", isPerm ? undefined : days, Date.now(), {
        planTier,
        ...(cycle ? { billingCycle: cycle } : {}),
        ...(pendingPay ? { verifiedUtr: target.utr, priceInr: target.planAmount } : {}),
      });
      await applyDevicePatch(deviceId, patch);
      const label =
        planTier === "vip_bypass"
          ? "VIP Bypass"
          : liveBilling?.plans?.[planTier]?.name || planMeta(planTier)?.name || planTier;
      showToast(`${label} applied.`);
    },
    [devices, applyDevicePatch, liveBilling, showToast],
  );

  const handleToggleAccess = useCallback(
    async (deviceId) => {
      const target = devices.find((d) => d.deviceId === deviceId);
      if (!target) return;
      if (statusOf(target, clock) === "approved") {
        await applyDevicePatch(deviceId, {
          status: "rejected",
          revokedAt: Date.now(),
        });
        showToast("Access turned OFF.");
        return;
      }
      if (isBypassDevice(target)) {
        const patch = approvalPatch("permanent", undefined, Date.now(), { planTier: "vip_bypass" });
        await applyDevicePatch(deviceId, patch);
        showToast("VIP Bypass turned ON.");
        return;
      }
      const pendingPay = hasPendingPayment(target);
      const tier =
        (pendingPay && planMeta(target.requestedPlan) ? target.requestedPlan : null) ||
        (planMeta(target.planTier) ? target.planTier : null) ||
        (planMeta(target.requestedPlan) ? target.requestedPlan : null) ||
        "standard";
      const cycle = target.billingCycle || "1m";
      const remoteDays = Number(liveBilling?.cycles?.[cycle]?.days);
      const days =
        Number.isFinite(remoteDays) && remoteDays > 0 ? Math.round(remoteDays) : cycleDays(cycle);
      const patch = approvalPatch("scheduled", days, Date.now(), {
        planTier: tier,
        billingCycle: cycle,
        ...(pendingPay ? { verifiedUtr: target.utr, priceInr: target.planAmount } : {}),
      });
      await applyDevicePatch(deviceId, patch);
      showToast(`${liveBilling?.plans?.[tier]?.name || planMeta(tier)?.name || "Plan"} turned ON.`);
    },
    [devices, clock, applyDevicePatch, liveBilling, showToast],
  );

  const handleExportUtrCsv = useCallback(
    (rows) => {
      const csv = [
        ["Name", "Email", "Plan", "Cycle", "Reference", "Amount INR", "Status"].join(","),
        ...rows.map((r) =>
          [r.name, r.email, r.planLabel, r.cycleLabel, r.utr || "—", r.amount, r.status]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `meflix_plan_purchases_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Plan purchase report exported.");
    },
    [showToast],
  );

  const unreadSupportCount = useMemo(
    () =>
      supportTickets.filter((t) => t.status !== "resolved" && (t.unreadForAdmin || t.status === "open"))
        .length,
    [supportTickets],
  );

  const visibleTVs = tvSessions.filter((session) => {
    const person = devices.find(
      (device) => device.deviceId === session.accountUid,
    );
    return [
      session.deviceName,
      person?.name,
      person?.email,
      session.accountUid,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase()),
    );
  });

  return (
    <>
      {/* 1. CINEMATIC LOCK SCREEN */}
      <LockScreen hidden={authorized} notice={lockNotice} onUnlock={handleUnlock} />

      {/* 2. EXECUTIVE WORKSPACE */}
      <div id="workspace" className="workspace concept-layout-root" hidden={!authorized}>
        <div className="concept-mobile-shell">
          {/* Top Bar with Active Tab Title */}
          <TopBar />

          <main className="concept-main-content">
            {!selectedDetailDevice && !["plans", "reports", "history", "support"].includes(currentTab) && (
              <StatsRow
                devices={devices}
                currentTab={currentTab}
                onSelectTab={handleSelectNavTab}
                isStreaming={isStreaming}
              />
            )}

            {selectedDetailDevice ? (
              <UserDetailScreen
                device={selectedDetailDevice}
                tvSessions={tvSessions}
                supportTickets={supportTickets}
                expirationDetails={expirationById.get(selectedDetailDevice.deviceId)}
                isStreaming={isStreaming}
                relativeTime={relativeTime}
                onBack={() => setSelectedDeviceId("")}
                onToggleAccess={handleToggleAccess}
                onChangePlan={handleChangePlan}
                onQuickApprove={handleQuickApprove}
                onRejectPayment={handleRejectPayment}
                onSaveNote={handleSaveNote}
                onOpenSupportTicket={(ticketId) => {
                  setSelectedDeviceId("");
                  handleSelectTicket(ticketId);
                  setCurrentTab("support");
                }}
                onDelete={(id) => {
                  setSelectedDeviceId("");
                  handleDelete(id);
                }}
              />
            ) : (
            <section className="concept-main-card">
              <div className="concept-card-header">
                <span className="concept-card-subtitle">
                  {currentTab === "plans"
                    ? "Edit prices, apps, durations & checkout live"
                    : currentTab === "reports"
                      ? "UTR usage, revenue & fleet analytics"
                      : currentTab === "history"
                        ? "Live & recent watching activity"
                        : currentTab === "support"
                        ? `${supportTickets.length} conversations`
                        : currentTab === "tvs"
                          ? `${visibleTVs.length} paired units`
                          : currentTab === "pin"
                            ? "System utilities & releases"
                            : `${filteredRows.length} requests`}
                </span>

                {/* Secondary Status Filter Chips (All, Approved, Expired, Paused) */}
                {isDeviceView && (
                  <StatusFilterChips
                    currentTab={currentTab}
                    onSelectTab={setCurrentTab}
                    totalCount={devices.length}
                    approvedCount={
                      devices.filter((d) => statusOf(d, clock) === "approved").length
                    }
                    paidCount={
                      devices.filter(
                        (d) =>
                          statusOf(d, clock) === "approved" &&
                          !isBypassDevice(d) &&
                          ["basic", "standard", "premium"].includes(d.planTier),
                      ).length
                    }
                    vipCount={
                      devices.filter(
                        (d) => statusOf(d, clock) === "approved" && isBypassDevice(d),
                      ).length
                    }
                    expiredCount={
                      devices.filter((d) => statusOf(d, clock) === "expired").length
                    }
                    rejectedCount={
                      devices.filter((d) => statusOf(d, clock) === "rejected").length
                    }
                  />
                )}
              </div>

              {/* When in Device Views: Integrated Search Bar */}
              {isDeviceView && (
                <div id="search-box" className="concept-search-bar">
                  <SearchIcon size={14} color="#849BB2" />
                  <input
                    id="search"
                    type="search"
                    value={searchQuery || ""}
                    onInput={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search devices, email, or name..."
                    aria-label="Search devices"
                  />
                  {Boolean(searchQuery) && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery("")}
                    >
                      ×
                    </button>
                  )}
                </div>
              )}

              {/* Device List */}
              <div
                id="view-devices"
                className="device-list-container"
                hidden={!isDeviceView}
              >
                <div id="device-list" className="device-cards-grid">
                  {filteredRows.length === 0 ? (
                    <div className="empty-state">
                      <p>
                        {syncState === "loading" && !devices.length
                          ? "Loading requests…"
                          : devices.length
                            ? searchQuery
                              ? `No matches found for "${searchQuery}"`
                              : "No devices in this category."
                            : "No devices registered yet. Installation requests appear here automatically."}
                      </p>
                    </div>
                  ) : (
                    filteredRows.map((device) => (
                      <DeviceCard
                        key={device.deviceId}
                        device={device}
                        isStreaming={isStreaming}
                        expirationDetails={expirationById.get(device.deviceId)}
                        relativeTime={relativeTime}
                        onOpenDetail={setSelectedDeviceId}
                        onToggleAccess={handleToggleAccess}
                        onChangePlan={handleChangePlan}
                        onQuickApprove={handleQuickApprove}
                        onRejectPayment={handleRejectPayment}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Connected TVs Section */}
              {currentTab === "tvs" && (
                <section className="tv-session-list" aria-label="Connected TVs">
                  <div className="list-meta-bar">
                    <span>{visibleTVs.length} connected TVs</span>
                    <span className="sub-policy-hint">One TV per account</span>
                  </div>
                  {tvError && (
                    <p className="inline-error" role="alert">
                      {tvError}{" "}
                      <button type="button" onClick={() => void refreshTVs()}>
                        Retry
                      </button>
                    </p>
                  )}
                  {tvState === "loading" && !tvSessions.length && (
                    <p className="empty-state">Loading connected TVs…</p>
                  )}
                  {tvState === "ready" && !visibleTVs.length && (
                    <p className="empty-state">
                      {searchQuery
                        ? "No matching TVs."
                        : "No TVs are paired yet."}
                    </p>
                  )}
                  {visibleTVs.map((session) => {
                    const person = devices.find(
                      (device) => device.deviceId === session.accountUid,
                    );
                    return (
                      <article
                        key={session.sessionId}
                        className="tv-session-row"
                      >
                        <div>
                          <h3>{session.deviceName}</h3>
                          <p>
                            {person?.name || "Account"}
                            {person?.email ? ` · ${person.email}` : ""}
                          </p>
                        </div>
                        <span className="row-secondary">
                          Paired {relativeTime(session.connectedAt)}
                        </span>
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => handleUnpairTV(session)}
                        >
                          Unpair TV
                        </button>
                      </article>
                    );
                  })}
                  {tvSessions.length >= 500 && (
                    <p className="row-secondary">
                      Showing up to 500 connected TVs.
                    </p>
                  )}
                </section>
              )}

              {/* Plans Management Tab */}
              <PlansTab
                hidden={currentTab !== "plans"}
                initialData={liveBilling}
                onLoad={loadBilling}
                onSave={saveBilling}
              />

              {/* Revenue & UTR Reports Tab */}
              <ReportsTab
                hidden={currentTab !== "reports"}
                devices={devices}
                clock={clock}
                onExportUtrCsv={handleExportUtrCsv}
              />

              {/* Watching History Tab */}
              <HistoryTab
                hidden={currentTab !== "history"}
                devices={devices}
                onSelectUser={(id) => setSelectedDeviceId(id)}
                relativeTime={relativeTime}
              />

              {/* Customer Support Tab */}
              <SupportTab
                hidden={currentTab !== "support"}
                tickets={supportTickets}
                messages={supportMessages}
                activeTicketId={activeTicketId}
                onSelectTicket={handleSelectTicket}
                onSendReply={handleSendSupportReply}
                onSetStatus={handleSetSupportStatus}
                onDeleteTicket={handleDeleteSupportTicket}
                onInspectUser={handleInspectSupportUser}
                relativeTime={relativeTime}
              />

              {/* Console Settings Tab */}
              <SecurityPinTab
                hidden={currentTab !== "pin"}
                onUpdatePin={handleUpdatePin}
                onLock={handleLock}
                onShowReleases={() => setReleasesOpen(true)}
                onShowBilling={() => setCurrentTab("plans")}
                onExport={handleExport}
                onRefresh={() => {
                  setRefreshAttempt((n) => n + 1);
                  showToast("Syncing with Firebase…");
                }}
              />
            </section>
            )}
          </main>

          <BottomNavBar
            currentTab={currentTab}
            onSelectTab={handleSelectNavTab}
            pendingCount={
              devices.filter((d) => statusOf(d, clock) === "pending" || hasPendingPayment(d)).length
            }
            supportCount={unreadSupportCount}
            tvCount={tvSessions.length}
          />
        </div>

          <ConfirmModal
            title={confirmModalData?.title}
            message={confirmModalData?.message}
            onCancel={closeConfirm}
            onConfirm={confirmModalData?.onConfirm}
          />

          <ReleaseModal
            open={releasesOpen}
            onClose={closeReleases}
            onLoad={loadRelease}
            onPublish={publishRelease}
          />

          <BillingModal
            open={billingOpen}
            onClose={closeBilling}
            onLoad={loadBilling}
            onSave={saveBilling}
          />

          {/* Toast */}
          {toastMessage && (
            <div id="toast" className="toast" role="status">
              {toastMessage}
            </div>
          )}
      </div>
    </>
  );
}
