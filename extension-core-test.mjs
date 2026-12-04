import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanion,normalizeBase,VERSION} from './extension/core.js';
function fixture({local={},session={},defer=false,failLogin=false,permission=true}={}){
 let time=100000,monotonic=0,logged=false,gets=0,checks=0,finish;const badges=[],notifications=[];const requests=[],intervals=new Map();let timer=0;
 const store=(seed)=>{const data=structuredClone(seed);return {data,setAccessLevel:async()=>{},get:async keys=>Object.fromEntries(keys.filter(k=>k in data).map(k=>[k,structuredClone(data[k])])),set:async values=>Object.assign(data,structuredClone(values)),remove:async k=>{delete data[k];}};};
 const chrome={runtime:{id:'a'.repeat(32)},permissions:{contains:async()=>permission},action:{setBadgeText:async value=>badges.push(value.text),setBadgeBackgroundColor:async()=>{}},storage:{local:store(local),session:store(session)}};
 const response=(status,data)=>new Response(JSON.stringify({version:VERSION,...data}),{status,headers:{'Content-Type':'application/json'}});
 const fetch=async(url,options)=>{
  const b=JSON.parse(options.body);requests.push({url,body:b,headers:options.headers,credentials:options.credentials});
  if(b.action==='login'){if(failLogin)return response(401,{error:'INVALID_CREDENTIALS'});logged=true;return response(200,{extensionToken:'ext1.TEST-ONLY',sessionRemainingMs:3600000,user:{username:'tester',fullName:'TEST USER',role:'user'}});}
  if(b.action==='logout'){logged=false;return response(200,{ok:true});}
  if(b.action==='session'){checks++;return logged?response(200,{sessionRemainingMs:3600000,user:{username:'tester',fullName:'TEST USER',role:'user'}}):response(401,{error:'UNAUTHENTICATED'});}
  if(b.action==='get'){
   gets++;const data={password:'TEST-ONLY-MASTER',remainingMs:90000,requestId:'TEST-REQUEST',version:VERSION};
   if(defer)return new Promise(resolve=>{finish=()=>resolve(response(200,data));});
   return new Response([JSON.stringify({type:'progress',step:2,version:VERSION}),JSON.stringify({type:'result',status:200,data}), ''].join('\n'),{headers:{'Content-Type':'application/x-ndjson'}});
  }throw new Error('Unexpected');
 };
 const build=()=>createCompanion({chrome,fetch,onState:async s=>notifications.push(structuredClone(s)),wall:()=>time,mono:()=>monotonic,schedule:(cb)=>{const id=++timer;intervals.set(id,cb);return id;},cancel:id=>intervals.delete(id)});
 const core=build();return {core,build,chrome,requests,badges,notifications,get gets(){return gets;},get checks(){return checks;},intervals,advance(ms){time+=ms;monotonic+=ms;},moveWall(ms){time+=ms;},finish:()=>finish(),revoke:()=>{logged=false;},login:async remember=>{await core.configure('https://test.invalid');return core.login('tester','TEST-PASSWORD-ONLY',remember);}};
}
test('config is HTTPS only, requires explicit host permission and stores no passwords on failed login',async()=>{
 for(const value of ['http://test.invalid','https://user:pass@test.invalid','https://test.invalid/path','https://test.invalid/?key=x'])assert.throws(()=>normalizeBase(value),/INVALID_URL/);
 const denied=fixture({permission:false});await assert.rejects(denied.core.configure('https://test.invalid'),/PERMISSION_REQUIRED/);
 const h=fixture({failLogin:true});await assert.rejects(h.login(true),/INVALID_CREDENTIALS/);assert.equal(h.chrome.storage.local.data.companionAuth,undefined);assert.equal(h.chrome.storage.session.data.companionAuth,undefined);
});
test('remember option persists only session token; ordinary mode and master remain in browser-session storage',async()=>{
 const h=fixture();await h.login(false);assert.equal(h.chrome.storage.local.data.companionAuth,undefined);assert.match(h.chrome.storage.session.data.companionAuth.token,/^ext1/);
 await h.core.startGet();await h.core.wait();const state=await h.core.snapshot();assert.equal(state.phase,'ready');assert.equal(state.masterExpiresAt,189000);
 assert.doesNotMatch(JSON.stringify(state)+JSON.stringify(h.chrome.storage.local.data),/TEST-ONLY-MASTER|TEST-PASSWORD-ONLY|ext1/);
 assert.equal(h.chrome.storage.session.data.companionState.master.password,'TEST-ONLY-MASTER');
 await h.core.logout();await h.login(true);assert.match(h.chrome.storage.local.data.companionAuth.token,/^ext1/);assert.doesNotMatch(JSON.stringify(h.chrome.storage.local.data),/TEST-PASSWORD/);
 assert.ok(h.requests.every(r=>r.credentials==='omit'));assert.equal(h.intervals.size,0);
});
test('close/reopen reads same job; duplicate Get shares one request; elapsed time and lifetime are real',async()=>{
 const h=fixture({defer:true});await h.login(true);await h.core.startGet();await h.core.startGet();assert.equal(h.gets,1);
 const first=await h.core.snapshot();assert.equal(first.phase,'pending');h.advance(27000);assert.equal((await h.core.snapshot()).startedAt,first.startedAt);
 h.finish();await h.core.wait();assert.equal((await h.core.snapshot()).durationMs,27000);
 const before=h.gets;await h.core.startGet();assert.equal(h.gets,before);
 h.advance(10000);assert.equal((await h.core.copy()).password,'TEST-ONLY-MASTER');assert.equal(h.checks,1);assert.equal((await h.core.snapshot()).masterExpiresAt,216000);
 h.advance(80000);await assert.rejects(h.core.copy(),/MASTER_EXPIRED/);assert.equal(h.chrome.storage.session.data.companionState.master,undefined);
});
test('revoked session cannot copy already cached master and purges the saved token/master',async()=>{
 const h=fixture();await h.login(true);await h.core.startGet();await h.core.wait();h.revoke();await assert.rejects(h.core.copy(),/UNAUTHENTICATED/);
 assert.equal((await h.core.snapshot()).user,null);assert.equal(h.chrome.storage.local.data.companionAuth,undefined);assert.equal(h.chrome.storage.session.data.companionState.master,undefined);
});
test('logout or source URL change prevents late Get result from appearing or surviving in storage',async()=>{
 for(const action of ['logout','configure']){
  const h=fixture({defer:true});await h.login(true);await h.core.startGet();h.advance(1000);
  if(action==='logout')await h.core.logout();else await h.core.configure('https://another.invalid');
  h.finish();await h.core.wait();const state=await h.core.snapshot();assert.equal(state.user,null);assert.notEqual(state.phase,'ready');assert.equal(h.chrome.storage.session.data.companionState.master,undefined);
 }
});
test('session expiry during Get clears cached credentials and ignores late completion',async()=>{
 const h=fixture({defer:true});await h.login(true);await h.core.startGet();h.advance(3600001);await h.core.expire();h.finish();await h.core.wait();assert.equal((await h.core.snapshot()).user,null);assert.equal(h.chrome.storage.session.data.companionState.master,undefined);
});
test('worker restart restores valid session and ready result, but marks unfinished job interrupted',async()=>{
 const h=fixture();await h.login(true);await h.core.startGet();await h.core.wait();const restored=h.build();assert.equal((await restored.snapshot()).phase,'ready');assert.equal((await restored.copy()).password,'TEST-ONLY-MASTER');
 h.chrome.storage.session.data.companionState={phase:'pending',startedAt:100000,step:2};h.advance(1000);const restarted=h.build();const state=await restarted.snapshot();assert.equal(state.phase,'error');assert.equal(state.error,'INTERRUPTED');assert.equal(state.user.username,'tester');
});
test('moving wall clock backward cannot extend lifetime while the worker is alive',async()=>{
 const h=fixture();await h.login(false);await h.core.startGet();await h.core.wait();h.advance(90000);h.moveWall(-120000);await h.core.expire();assert.equal((await h.core.snapshot()).masterExpiresAt,null);
});

test('OK badge and cached password disappear on expiry without opening the popup or another HRM fetch',async()=>{
 const h=fixture();await h.login(true);await h.core.startGet();await h.core.wait();assert.equal(h.badges.at(-1),'OK');
 assert.equal(h.notifications.at(-1).masterExpiresAt,189000);const requests=h.requests.length;
 h.advance(89000);await h.core.expire();
 assert.equal(h.badges.at(-1),'');assert.equal(h.chrome.storage.session.data.companionState.master,undefined);
 assert.equal(h.notifications.at(-1).masterExpiresAt,null);assert.equal(h.requests.length,requests);
 await h.core.startGet();await h.core.wait();assert.equal(h.badges.at(-1),'OK');assert.equal(h.gets,2);
});
test('worker startup repaints stale OK when master expired or browser session storage was lost',async()=>{
 const h=fixture();await h.login(true);await h.core.startGet();await h.core.wait();h.advance(90000);
 await h.build().snapshot();assert.equal(h.badges.at(-1),'');
 delete h.chrome.storage.session.data.companionState;await h.build().snapshot();assert.equal(h.badges.at(-1),'');
});
test('logout clears the ready badge and expires all visible deadlines',async()=>{
 const h=fixture();await h.login(true);await h.core.startGet();await h.core.wait();await h.core.logout();
 assert.equal(h.badges.at(-1),'');assert.equal(h.notifications.at(-1).user,null);assert.equal(h.notifications.at(-1).masterExpiresAt,null);
});
