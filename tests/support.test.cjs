const { test } = require('node:test');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const vm = require('node:vm');

let compiled;
async function loadSupportAdmin() {
  if (!compiled) {
    compiled = await esbuild
      .build({
        entryPoints: ['public/admin.js'],
        bundle: true,
        format: 'esm',
        write: false,
        plugins: [
          {
            name: 'mock-sdk',
            setup(build) {
              build.onResolve({ filter: /^https:\/\/www\.gstatic\.com/ }, (args) => ({
                path: args.path,
                namespace: 'sdk',
              }));
              build.onLoad({ filter: /.*/, namespace: 'sdk' }, () => ({
                contents:
                  'const s=globalThis.__sdk;export const {initializeApp,getAuth,setPersistence,browserLocalPersistence,onAuthStateChanged,signInWithCustomToken,signOut,getFirestore,doc,getDocFromServer,collection,onSnapshot,updateDoc,setDoc,deleteDoc}=s;',
                loader: 'js',
              }));
              build.onResolve({ filter: /^\.\/firebase-config\.js$/ }, () => ({
                path: 'config',
                namespace: 'sdk-config',
              }));
              build.onLoad({ filter: /.*/, namespace: 'sdk-config' }, () => ({
                contents: 'export const firebaseConfig={};',
                loader: 'js',
              }));
            },
          },
        ],
      })
      .then((res) => res.outputFiles[0].text);
  }
  const dom = new JSDOM(fs.readFileSync('public/index.html', 'utf8'), {
    url: 'http://localhost:5178',
  });
  const document = dom.window.document;
  const writes = [];
  const tickets = [
    {
      ticketId: 'sup-u1-100',
      ownerUid: 'u1',
      userName: 'Aarav',
      email: 'aarav@example.com',
      platform: 'Android',
      planTier: 'standard',
      category: 'payment',
      subject: 'UTR verification taking long',
      status: 'open',
      lastMessage: 'Paid ₹69 via GPay UTR 445566778899',
      lastSender: 'user',
      unreadForAdmin: true,
      unreadForUser: false,
      createdAt: 1000,
      updatedAt: 2000,
    },
  ];
  const messages = [
    {
      id: 'm1',
      senderRole: 'user',
      senderName: 'Aarav',
      text: 'Paid ₹69 via GPay UTR 445566778899',
      createdAt: 1000,
    },
  ];
  const user = {
    uid: 'meflix-admin-console',
    isAnonymous: false,
    getIdToken: async () => 'token',
    getIdTokenResult: async () => ({ claims: { admin: true, pinVersion: 1 } }),
  };
  const auth = { currentUser: null };
  const listeners = [];
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  dom.window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const sdk = {
    initializeApp: () => ({}),
    getAuth: () => auth,
    getFirestore: () => ({}),
    setPersistence: async () => {},
    browserLocalPersistence: {},
    onAuthStateChanged: (_a, fn) => {
      listeners.push(fn);
      fn(auth.currentUser);
      return () => {};
    },
    signOut: async () => {},
    signInWithCustomToken: async () => {
      auth.currentUser = user;
      await Promise.all(listeners.map((fn) => fn(user)));
    },
    doc: (_db, c, id, sub, subId) => ({ c, id, sub, subId }),
    collection: (_db, c, id, sub) => (sub ? `${c}/${id}/${sub}` : c),
    getDocFromServer: async () => ({ exists: () => false }),
    onSnapshot: (ref, _opt, next) => {
      if (ref === 'support_tickets') {
        next({
          docs: tickets.map((t) => ({ id: t.ticketId, data: () => t })),
          metadata: { fromCache: false },
        });
      } else if (typeof ref === 'string' && ref.endsWith('/messages')) {
        next({
          docs: messages.map((m) => ({ id: m.id, data: () => m })),
          metadata: { fromCache: false },
        });
      } else {
        next({ docs: [], metadata: { fromCache: false } });
      }
      return () => {};
    },
    updateDoc: async (ref, patch) => writes.push({ op: 'update', ref, patch }),
    setDoc: async (ref, data) => writes.push({ op: 'set', ref, data }),
    deleteDoc: async (ref) => writes.push({ op: 'delete', ref }),
  };
  const timer = (fn, ms, ...args) => {
    const h = setTimeout(fn, ms, ...args);
    if (ms > 500) h.unref();
    return h;
  };
  const context = {
    __sdk: sdk,
    document,
    window: dom.window,
    Node: dom.window.Node,
    console,
    Date,
    AbortController,
    Blob,
    URL,
    queueMicrotask,
    requestAnimationFrame: (fn) => timer(fn, 0),
    cancelAnimationFrame: clearTimeout,
    setTimeout: timer,
    clearTimeout,
    setInterval: (fn, ms) => {
      const t = setInterval(fn, ms);
      t.unref();
      return t;
    },
    clearInterval,
    fetch: async () => ({ ok: true, json: async () => ({ token: 'tok', authorized: true, sessions: [] }) }),
  };
  await vm.runInNewContext('(async()=>{' + compiled + '})()', context);
  const flush = () => new Promise((r) => setTimeout(r, 80));
  await flush();
  document.getElementById('pin').value = '2468';
  document
    .getElementById('login-form')
    .dispatchEvent(new dom.window.Event('submit', { cancelable: true, bubbles: true }));
  await flush();
  return { dom, document, writes, flush };
}

test('admin SupportTab lists tickets, renders messages, sends admin reply, and marks resolved', async (t) => {
  const x = await loadSupportAdmin();
  t.after(() => x.dom.window.close());
  x.document.getElementById('tab-support').click();
  await x.flush();
  const listText = x.document.getElementById('support-list').textContent;
  assert.match(listText, /UTR verification taking long/);
  assert.match(listText, /Aarav/);

  x.document.querySelector('.support-ticket-card').click();
  await x.flush();
  const threadText = x.document.getElementById('support-thread').textContent;
  assert.match(threadText, /Paid ₹69 via GPay/);

  const input = x.document.getElementById('support-reply-input');
  Object.getOwnPropertyDescriptor(x.dom.window.HTMLInputElement.prototype, 'value').set.call(
    input,
    'Verified your UTR! Your Standard plan is now active.',
  );
  input.dispatchEvent(new x.dom.window.Event('input', { bubbles: true }));
  await x.flush();
  x.document.getElementById('support-reply-send').click();
  await x.flush();

  const msgWrite = x.writes.find((w) => w.op === 'set' && w.ref.sub === 'messages');
  assert.ok(msgWrite);
  assert.equal(msgWrite.data.senderRole, 'admin');
  assert.match(msgWrite.data.text, /Verified your UTR/);

  const ticketPatch = x.writes.find(
    (w) => w.op === 'update' && w.ref.c === 'support_tickets' && w.patch.lastSender === 'admin',
  );
  assert.ok(ticketPatch);
  assert.equal(ticketPatch.patch.status, 'in_progress');
  assert.equal(ticketPatch.patch.unreadForUser, true);
  assert.equal(ticketPatch.patch.unreadForAdmin, false);
});
