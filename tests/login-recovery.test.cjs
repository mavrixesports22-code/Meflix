const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./console-harness.cjs');

test('login verifies the server session once rather than repeating it in the auth observer',async()=>{
  const x=await setup();await x.login();
  assert.equal(x.api.filter(row=>row.url.endsWith('/session')).length,1);
  assert.equal(x.document.getElementById('workspace').hidden,false);
});

test('a stalled Firebase bootstrap re-enables sign-in with a retry message',async()=>{
  const x=await setup({deferBootstrap:true,authTimeoutMs:40});await x.login();
  assert.equal(x.document.getElementById('workspace').hidden,true);
  assert.equal(x.document.getElementById('sign-in').disabled,false);
  assert.match(x.document.getElementById('login-error').textContent,/retry|timed out/i);
});

test('a late Firebase sign-in cannot open the console after the login deadline',async()=>{
  let finish;
  const x=await setup({signInWait:new Promise(resolve=>{finish=resolve;}),authTimeoutMs:40});
  await x.login();
  assert.equal(x.document.getElementById('workspace').hidden,true);
  assert.match(x.document.getElementById('login-error').textContent,/timed out/i);
  assert.equal(x.document.getElementById('sign-in').disabled,false);
  finish();await x.flush();
  assert.equal(x.document.getElementById('workspace').hidden,true);
  assert.equal(x.reads.length,0);
  await x.login();
  assert.equal(x.document.getElementById('workspace').hidden,false);
});

test('rapid duplicate submits issue only one PIN request',async()=>{
  const x=await setup();const form=x.document.getElementById('login-form');
  x.document.getElementById('pin').value='2468';
  for(let i=0;i<3;i++)form.dispatchEvent(new x.dom.window.Event('submit',{cancelable:true,bubbles:true}));
  await x.flush();assert.equal(x.api.filter(row=>row.url.endsWith('/login')).length,1);
});
