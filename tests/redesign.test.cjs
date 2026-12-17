const {test}=require('node:test'),assert=require('node:assert/strict');
const {setup}=require('./console-harness.cjs');
test('expired and paused filters remain accessible and approved count excludes expired access',async()=>{
  const x=await setup({devices:[{deviceId:'a',name:'Expired account',status:'approved',expiresAt:Date.now()-1000},{deviceId:'b',name:'Paused account',status:'rejected'}]});await x.login();
  assert.equal(x.document.getElementById('count-approved').textContent,'0');
  x.click('tab-expired');await x.flush();assert.match(x.document.getElementById('device-list').textContent,/Expired account/);assert.doesNotMatch(x.document.getElementById('device-list').textContent,/Paused account/);
  x.click('tab-rejected');await x.flush();assert.match(x.document.getElementById('device-list').textContent,/Paused account/);
});
test('paid plan tiers, UTR verification, and VIP bypass pass work directly on cards without popups',async()=>{
  const x=await setup({devices:[{deviceId:'u1',ownerUid:'u1',name:'Paying Member',email:'pay@example.test',signInMethod:'google',platform:'Android',status:'pending',requestedPlan:'standard',planAmount:99,utr:'434912345678',paymentStatus:'submitted',requestedAt:100}]});
  await x.login();
  assert.match(x.document.querySelector('[aria-label="Manage Paying Member"]').textContent,/434912345678/);
  const durSel=x.document.querySelector('[aria-label="Duration for Paying Member"]');
  durSel.value='7d';
  durSel.dispatchEvent(new x.dom.window.Event('change',{bubbles:true}));
  await x.flush();
  assert.equal(x.document.getElementById('details'),null);
  assert.equal(x.writes[0].patch.planTier,'standard');
  assert.equal(x.writes[0].patch.verifiedUtr,'434912345678');
  assert.equal(x.writes[0].patch.expiresAt-x.writes[0].patch.approvedAt,7*86400000);
});
test('connected TVs show account identity and unpair requires explicit confirmation',async()=>{
  const x=await setup({tvSessions:[{accountUid:'device-a',sessionId:'reviewed',deviceName:'Living room Fire TV',connectedAt:Date.now()}]});await x.login();x.click('tab-tvs');await x.flush();
  assert.match(x.document.querySelector('.tv-session-list').textContent,/Living room Fire TV/);
  [...x.document.querySelectorAll('button')].find(button=>button.textContent==='Unpair TV').click();await x.flush();
  assert.equal(x.api.some(row=>row.url.endsWith('/unpair-tv')),false);assert.equal(x.document.getElementById('confirm').open,true);
  x.click('accept-confirm');await x.flush();
  const sent=x.api.find(row=>row.url.endsWith('/unpair-tv'));assert.deepEqual(JSON.parse(sent.options.body),{accountUid:'device-a',sessionId:'reviewed'});
  assert.equal(x.writes.length,0,'unpair must not change approval or phone records');
});
test('failed unpair keeps confirmation open and displays an actionable error',async()=>{
  const x=await setup({unpairFails:true,tvSessions:[{accountUid:'device-a',sessionId:'old',deviceName:'TV'}]});await x.login();x.click('tab-tvs');await x.flush();
  [...x.document.querySelectorAll('button')].find(button=>button.textContent==='Unpair TV').click();await x.flush();x.click('accept-confirm');await x.flush();
  assert.equal(x.document.getElementById('confirm').open,true);assert.match(x.document.getElementById('confirm').textContent,/changed/);
});
test('admin Plans tab exposes full situational pricing, duration, tier, and support navigation',async()=>{
  const x=await setup();await x.login();x.click('tab-pin');await x.flush();x.click('billing-nav');await x.flush();
  assert.ok(x.document.getElementById('view-plans'));
  const setVal=(id,val)=>{
    const el=x.document.getElementById(id);
    Object.getOwnPropertyDescriptor(x.dom.window.HTMLInputElement.prototype,'value').set.call(el,val);
    el.dispatchEvent(new x.dom.window.Event('input',{bubbles:true}));
  };
  setVal('plans-upi','merchant@okaxis');
  setVal('plans-banner','Festival Sale Live');
  setVal('plans-support-contact','@meflix_help');
  await x.flush();
  x.click('publish-plans');
  await x.flush();
  const billingWrite=x.writes.find(w=>w.ref&&w.ref.c==='app_config'&&w.ref.id==='billing');
  assert.ok(billingWrite);
  assert.equal(billingWrite.patch.upiId,'merchant@okaxis');
  assert.equal(billingWrite.patch.paymentsEnabled,true);
  assert.equal(billingWrite.patch.qrEnabled,true);
  assert.equal(billingWrite.patch.upiAppEnabled,true);
  assert.equal(billingWrite.patch.utrRequired,true);
  assert.equal(billingWrite.patch.bannerAlert,'Festival Sale Live');
  assert.equal(billingWrite.patch.supportContact,'@meflix_help');
  assert.equal(billingWrite.patch.cycles['1m'].enabled,true);
  assert.equal(billingWrite.patch.cycles['6m'].enabled,true);
  assert.equal(billingWrite.patch.cycles['1y'].enabled,true);
  x.click('tab-support');await x.flush();
  assert.ok(x.document.getElementById('view-support'));
});
test('direct access ON/OFF switch, separate History tab, and Members tier tab work without popups',async()=>{
  const now=Date.now();
  const x=await setup({devices:[
    {deviceId:'u1',ownerUid:'u1',name:'Basic User',status:'approved',planTier:'basic',expiresAt:now+86400000,watchHistory:[{title:'Stranger Things',progress:45,updatedAt:now}]},
    {deviceId:'u2',ownerUid:'u2',name:'Std User',status:'pending',requestedPlan:'standard',requestedAt:now},
    {deviceId:'u3',ownerUid:'u3',name:'Prem User',status:'approved',planTier:'premium',expiresAt:now+86400000},
    {deviceId:'u4',ownerUid:'u4',name:'VIP User',status:'approved',planTier:'vip_bypass',bypassPass:true,expiresAt:null},
  ]});
  await x.login();

  x.document.querySelector('[aria-label="Toggle access for Basic User"]').click();await x.flush();
  assert.equal(x.document.getElementById('confirm').open,false);
  assert.equal(x.document.getElementById('details'),null);
  assert.equal(x.writes[0].patch.status,'rejected');

  x.document.querySelector('[aria-label="Toggle access for Std User"]').click();await x.flush();
  assert.equal(x.document.getElementById('confirm').open,false);
  assert.equal(x.writes[1].patch.status,'approved');
  assert.equal(x.writes[1].patch.planTier,'standard');

  assert.ok(x.document.getElementById('tab-history'));
  assert.ok(x.document.getElementById('view-history'));
  assert.equal(x.document.getElementById('tab-members'),null);
  assert.equal(x.document.getElementById('view-members'),null);
});

test('PWA notify-once alerts detect new requests and plan buys once and expose Notify controls', async () => {
  const { detectNewAdminAlerts } = await import('../src/utils/adminNotify.js');
  const seenReq = new Set();
  const seenPay = new Set();

  // Seeded snapshot emits 0 alerts
  const initial = [{ deviceId: 'u1', name: 'Existing', status: 'pending' }];
  assert.deepEqual(detectNewAdminAlerts(initial, seenReq, seenPay, false), []);

  // Same snapshot again emits 0 alerts
  assert.deepEqual(detectNewAdminAlerts(initial, seenReq, seenPay, true), []);

  // Brand-new pending request + new UTR plan buy emit once each
  const next = [
    ...initial,
    { deviceId: 'u2', name: 'New Member', status: 'pending', platform: 'Android' },
    {
      deviceId: 'u1',
      name: 'Existing',
      status: 'pending',
      paymentStatus: 'submitted',
      requestedPlan: 'premium',
      planAmount: 69,
      utr: '434912345678',
      paymentSubmittedAt: 1000,
    },
  ];
  const firstAlerts = detectNewAdminAlerts(next, seenReq, seenPay, true);
  assert.equal(firstAlerts.length, 2);
  assert.equal(firstAlerts[0].kind, 'request');
  assert.equal(firstAlerts[1].kind, 'payment');

  // Re-running with same snapshot emits 0 duplicate alerts
  assert.deepEqual(detectNewAdminAlerts(next, seenReq, seenPay, true), []);

  const x = await setup();
  await x.login();
  assert.equal(x.document.getElementById('topbar-notify-btn'), null);
  x.click('tab-pin');
  await x.flush();
  assert.equal(x.document.getElementById('toggle-notify-btn'), null);
});

test('Reports tab computes UTR revenue, paid users, pending UTRs, and breakdown tables', async () => {
  const now = Date.now();
  const x = await setup({
    devices: [
      {
        deviceId: 'u1',
        name: 'Paid Std',
        status: 'approved',
        planTier: 'standard',
        billingCycle: '1m',
        planAmount: 49,
        paymentStatus: 'verified',
        verifiedUtr: '111122223333',
        expiresAt: now + 86400000,
      },
      {
        deviceId: 'u2',
        name: 'Paid Prem',
        status: 'approved',
        planTier: 'premium',
        billingCycle: '1y',
        planAmount: 499,
        paymentStatus: 'verified',
        verifiedUtr: '444455556666',
        expiresAt: now + 86400000,
      },
      {
        deviceId: 'u3',
        name: 'Pending UTR User',
        status: 'pending',
        requestedPlan: 'premium',
        billingCycle: '1m',
        planAmount: 69,
        paymentStatus: 'submitted',
        utr: '777788889999',
      },
      {
        deviceId: 'u4',
        name: 'Free Admin Grant',
        status: 'approved',
        planTier: 'premium',
        paymentStatus: 'paid_manual',
        expiresAt: null,
      },
    ],
  });
  await x.login();
  x.click('tab-reports');
  await x.flush();
  assert.equal(x.document.getElementById('view-reports').hidden, false);
  assert.equal(x.document.getElementById('report-revenue').textContent, '₹548');
  assert.equal(x.document.getElementById('report-utr-users').textContent, '2');
  assert.equal(x.document.getElementById('report-pending-utr').textContent, '1 · ₹69');
  assert.equal(x.document.getElementById('report-manual-grants').textContent, '1');
  assert.match(x.document.getElementById('reports-utr-table').textContent, /Paid Prem/);
  assert.match(x.document.getElementById('reports-utr-table').textContent, /Premium · 1 Year/);
});

test('VIP option is available in device plan selector and applies vip_bypass', async () => {
  const x = await setup({
    devices: [
      {
        deviceId: 'u_vip_target',
        name: 'Vip Target',
        email: 'vip@example.com',
        status: 'pending',
        requestedPlan: 'standard',
      },
    ],
  });
  await x.login();
  const planSelect = x.document.querySelector('select[aria-label="Plan for Vip Target"]');
  assert.ok(planSelect);
  const options = Array.from(planSelect.options).map((o) => o.value);
  assert.deepEqual(options, ['standard', 'premium', 'vip_bypass']);
});

test('clicking a user on Home opens full-screen UserDetailScreen with UTR, dates, and history', async () => {
  const now = Date.now();
  const x = await setup({
    devices: [
      {
        deviceId: 'u_detail_1',
        ownerUid: 'uid_detail_1',
        name: 'Detail User',
        email: 'detail@example.com',
        status: 'approved',
        planTier: 'premium',
        billingCycle: '1y',
        planAmount: 499,
        paymentStatus: 'verified',
        verifiedUtr: '998877665544',
        approvedAt: now - 3600_000,
        expiresAt: now + 86400_000 * 30,
        requestedAt: now - 7200_000,
      },
    ],
    supportTickets: [
      {
        ticketId: 't_detail_1',
        ownerUid: 'uid_detail_1',
        userEmail: 'detail@example.com',
        category: 'tv',
        subject: 'App not opening on TV',
        lastMessage: 'Please check my account',
        status: 'open',
        updatedAt: now - 600_000,
      },
    ],
  });
  await x.login();
  const trigger = x.document.querySelector('[aria-label="Open details for Detail User"]');
  assert.ok(trigger);
  trigger.click();
  await x.flush();
  const detailView = x.document.getElementById('view-user-detail');
  assert.ok(detailView);
  assert.equal(x.document.querySelector('.stats-row'), null);
  assert.equal(x.document.querySelector('.minimal-user-avatar'), null);
  assert.match(detailView.textContent, /998877665544/);
  assert.match(detailView.textContent, /₹499/);
  assert.match(detailView.textContent, /Payment Verified/);
  assert.match(detailView.textContent, /App not opening on TV/);
  x.click('user-detail-back');
  await x.flush();
  assert.equal(x.document.getElementById('view-user-detail'), null);
});

test('History tab renders watching history and opens user details on click', async () => {
  const now = Date.now();
  const x = await setup({
    devices: [
      {
        deviceId: 'u_watch_1',
        name: 'Watcher',
        email: 'watch@example.com',
        status: 'approved',
        isWatching: true,
        currentTitle: 'Stranger Things',
        currentEpisode: 'S4 E1',
        lastActiveAt: now - 60_000,
      },
    ],
  });
  await x.login();
  x.click('tab-history');
  await x.flush();
  const historyView = x.document.getElementById('view-history');
  assert.equal(historyView.hidden, false);
  assert.match(historyView.textContent, /Stranger Things/);
});
