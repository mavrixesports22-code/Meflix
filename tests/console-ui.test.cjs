const{test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const{JSDOM}=require('jsdom');
const{setup}=require('./console-harness.cjs');
test('console uses numeric PIN without email, stays locked until server-backed sign-in, and clears PIN',async()=>{const x=await setup();assert.equal(x.document.querySelector('input[type=email]'),null);assert.equal(x.document.getElementById('workspace').hidden,true);await x.login();assert.equal(x.document.getElementById('workspace').hidden,false);assert.equal(x.document.getElementById('pin').value,'');assert.equal(JSON.parse(x.api[0].options.body).pin,'2468');assert.equal(x.document.querySelectorAll('.device-card').length,2);assert.equal(x.document.querySelectorAll('.device-row script').length,0);});
test('device details approve permanent access, save notes and require confirmation to pause',async()=>{const x=await setup();await x.login();x.document.querySelector('[aria-label="Manage Living room TV"]').click();await x.flush();assert.equal(x.document.getElementById('access-mode').value,'permanent');x.click('approve');await x.flush();assert.equal(x.writes[0].patch.expiresAt,null);assert.equal(x.writes[0].patch.status,'approved');x.document.querySelector('[aria-label="Manage Living room TV"]').click();await x.flush();x.document.getElementById('device-note').value='Family TV';[...x.document.querySelectorAll('button')].find(b=>b.textContent==='Save note').click();await x.flush();assert.equal(x.writes[1].patch.note,'Family TV');x.click('revoke');await x.flush();assert.equal(x.document.getElementById('confirm').open,true);assert.equal(x.writes.length,2);x.click('accept-confirm');await x.flush();assert.equal(x.writes[2].patch.status,'rejected');});
test('PIN settings validates confirmation then calls server and locks the console',async()=>{const x=await setup();await x.login();x.click('tab-pin');await x.flush();x.document.getElementById('current-pin').value='2468';x.document.getElementById('new-pin').value='1357';x.document.getElementById('confirm-pin').value='9999';x.document.getElementById('pin-form').dispatchEvent(new x.dom.window.Event('submit',{cancelable:true}));await x.flush();assert.match(x.document.getElementById('pin-error').textContent,/do not match/);assert.equal(x.api.filter(r=>r.url.endsWith('/pin')).length,0);x.document.getElementById('confirm-pin').value='1357';x.document.getElementById('pin-form').dispatchEvent(new x.dom.window.Event('submit',{cancelable:true}));await x.flush();assert.equal(x.api.filter(r=>r.url.endsWith('/pin')).length,1);assert.equal(x.document.getElementById('workspace').hidden,true);assert.equal(x.document.getElementById('new-pin').value,'');});

test('PIN can be typed into a visible form and submitted by the sign-in button', async () => {
  const x = await setup();
  const input = x.document.getElementById('pin');
  assert.equal(input.readOnly, false);
  assert.equal(input.inputMode, 'numeric');
  assert.equal(input.type, 'password');
  x.document.querySelector('[aria-label="Show PIN"]').click();
  await x.flush();
  assert.equal(input.type, 'text');
  input.value = '2468';
  x.click('sign-in');
  await x.flush();
  assert.equal(x.api.filter(row => row.url.endsWith('/login')).length, 1);
  assert.equal(x.document.getElementById('workspace').hidden, false);
  assert.equal(input.value, '');
});
test('release settings keep platform update metadata working',async()=>{const x=await setup();await x.login();x.click('updates-nav');await x.flush();await x.flush();x.document.getElementById('release-name').value='1.5.0';x.document.getElementById('release-name').dispatchEvent(new x.dom.window.Event('input',{bubbles:true}));x.document.getElementById('release-code').value='9';x.document.getElementById('release-code').dispatchEvent(new x.dom.window.Event('input',{bubbles:true}));x.document.getElementById('release-url').value='https://example.test/update.apk';x.document.getElementById('release-url').dispatchEvent(new x.dom.window.Event('input',{bubbles:true}));x.document.getElementById('release-notes').value='Native search\nDevice access';x.document.getElementById('release-notes').dispatchEvent(new x.dom.window.Event('input',{bubbles:true}));await x.flush();x.document.getElementById('release-form').dispatchEvent(new x.dom.window.Event('submit',{cancelable:true}));await x.flush();assert.equal(x.writes[0].ref.id,'version_tv');assert.equal(x.writes[0].patch.versionCode,9);assert.equal(x.writes[0].patch.platform,'tv');assert.equal(x.writes[0].patch.changelog.length,2);});
