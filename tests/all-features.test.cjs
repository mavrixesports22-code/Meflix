const{test}=require('node:test');const assert=require('node:assert/strict');const{setup}=require('./console-harness.cjs');
test('live metrics, history, search and permanent access work without network/IP grants',async()=>{
 const now=Date.now();const devices=[{deviceId:'a',ownerUid:'a',name:'Family TV',platform:'Fire TV',status:'approved',expiresAt:null,isWatching:true,lastActiveAt:now,currentTitle:'Example show',currentProgress:62,watchHistory:[{title:'Example show',progress:62,updatedAt:now}]},{deviceId:'b',ownerUid:'b',name:'Phone',platform:'Android',status:'pending',requestedAt:now}];
 const x=await setup({devices});await x.login();
 assert.equal(x.document.getElementById('count-all').textContent,'2');assert.equal(x.document.getElementById('count-watching').textContent,'1');assert.equal(x.document.getElementById('count-approved').textContent,'1');assert.equal(x.document.getElementById('tab-whitelist'),null);assert.ok(x.document.getElementById('tab-history'));
 const cardButtons=[...x.document.querySelector('[aria-label="Manage Family TV"]').querySelectorAll('button')];assert.equal(cardButtons.some(b=>b.textContent.includes('History')),false);
 const durSelect=x.document.querySelector('[aria-label="Duration for Family TV"]');assert.equal(durSelect.value,'perm');
 assert.equal(x.document.getElementById('details'),null);
 assert.equal(x.reads.some(r=>r==='whitelisted_ips'),false);
});
test('preview URL and a forged browser storage flag cannot authorize or subscribe',async()=>{const x=await setup({url:'http://localhost:5178/?preview=1',localFlag:true});assert.equal(x.document.getElementById('workspace').hidden,true);assert.equal(x.reads.length,0);});
test('failed server PIN verification cannot fall back to browser/Firestore defaults',async()=>{const x=await setup({loginFails:true});await x.login();assert.equal(x.document.getElementById('workspace').hidden,true);assert.equal(x.reads.length,0);assert.match(x.document.getElementById('login-error').textContent,/unavailable/);});

test('PIN form is available while Firebase initializes',async()=>{
 const x=await setup({deferBootstrap:true});
 assert.equal(x.document.getElementById('lock').hidden,false);
 assert.equal(x.document.getElementById('pin').readOnly,false);
 assert.equal(x.document.getElementById('sign-in').disabled,false);
 assert.equal(x.reads.length,0);
});
