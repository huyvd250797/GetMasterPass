import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {PGlite} from '@electric-sql/pglite';
import {JSDOM} from 'jsdom';
import {createMasterReader} from './lib/master-cache.mjs';
import {createStore} from './lib/store.mjs';
import {sealMaster,openMaster,sharedCacheScope} from './lib/shared-master.mjs';
import {resolvePasswordTarget} from './lib/hrm-browser.mjs';
import {handleMasterRequest} from './lib/master-api.mjs';
import {APP_VERSION} from './lib/app-version.mjs';
import {digest,configStamp} from './lib/security.mjs';
import {testEnv,testHeaders,token,userId,testStore} from './test-support/auth-fixture.mjs';
const eduEnv={...testEnv,HRM_PASSWORD_KIND:'edu'},origin='https://master-test.invalid';
const req=()=>new Request(origin+'/api/edu-password',{method:'POST',headers:{Origin:origin,'X-Master-Request':'1','X-App-Version':APP_VERSION,...testHeaders}});

test('EDU cache cannot replace or decrypt Master cache; concurrent RAM reads stay separate',async()=>{
 let calls=[];const read=createMasterReader({reader:async env=>{calls.push(env.HRM_PASSWORD_KIND||'master');return {password:env.HRM_PASSWORD_KIND==='edu'?'EDU-TEST':'MASTER-TEST',remainingMs:90000};}});
 try{
  const [a,b]=await Promise.all([read(testEnv),read(eduEnv)]);assert.equal(a.password,'MASTER-TEST');assert.equal(b.password,'EDU-TEST');
  assert.equal((await read(testEnv)).source,'memory');assert.equal((await read(eduEnv)).source,'memory');assert.equal(calls.length,2);
  assert.notEqual(sharedCacheScope(testEnv),sharedCacheScope(eduEnv));
  const sealed=sealMaster(eduEnv,{password:'EDU-TEST',remainingMs:60000});
  const row={payload:sealed.payload,expires_at:sealed.expiresAt,remaining_ms:60000,read_at_ms:performance.now()};
  assert.equal(openMaster(eduEnv,row).password,'EDU-TEST');assert.equal(openMaster(testEnv,row),null);
 }finally{read.clear();}
});
function targetFixture(html){
 const dom=new JSDOM(html,{runScripts:'outside-only'});dom.window.CSS={escape:v=>v.replace(/[^a-zA-Z0-9_-]/g,'\\$&')};
 return {dom,page:{$$:async()=>[],evaluate:async(fn,arg)=>{dom.window.__args=arg;return JSON.parse(JSON.stringify(dom.window.eval('('+fn.toString()+')(__args)')));}}};
}
test('EDU reader chooses exact menu label and its own counter even with the same gen-pass class',async()=>{
 const h=targetFixture('<a id="master" class="gen-pass"><span id="timer">283</span>Mật khẩu master</a><a id="edu" class="gen-pass"><span id="timerEdu">284</span>Mật khẩu EDU</a>');
 try{
  assert.deepEqual(await resolvePasswordTarget(h.page,eduEnv),{copySelector:'#edu',timerSelector:'#timerEdu'});
  assert.deepEqual(await resolvePasswordTarget(h.page,testEnv),{copySelector:'#master',timerSelector:'#timer'});
 }finally{h.dom.window.close();}
});
test('missing, duplicate or counterless EDU fails instead of falling back to Master',async()=>{
 for(const html of ['<a class="gen-pass"><span id="timer">283</span>Mật khẩu master</a>',
 '<a>Mật khẩu EDU</a><span id="timer">284</span>',
 '<a><span>283</span>Mật khẩu EDU</a><a><span>284</span>Mật khẩu EDU</a>']){
  const h=targetFixture(html);try{await assert.rejects(resolvePasswordTarget(h.page,eduEnv),e=>e.code==='EDU_UI_CHANGED');}finally{h.dom.window.close();}
 }
});
test('EDU uses existing final authorization and does not deliver a revoked result',async()=>{
 let typed;
 const response=await handleMasterRequest(req(),{env:testEnv,passwordKind:'edu',store:{...testStore(),finishGetVerified:async()=>({status:'denied',error_code:'UNAUTHENTICATED'})},logger:()=>{},reader:async env=>{typed=env.HRM_PASSWORD_KIND;return {password:'NEVER-DELIVER-EDU',remainingMs:90000};}});
 assert.equal(typed,'edu');assert.equal(response.status,401);assert.doesNotMatch(await response.text(),/NEVER-DELIVER/);
});
test('PostgreSQL records EDU separately, independent gate permits immediate other-kind Get, history includes both',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('./database/schema.sql',import.meta.url),'utf8'));
 const store=createStore(async(q,p=[])=>(await db.query(q,p)).rows,statements=>db.transaction(async tx=>{const result=[];for(const [q,p] of statements)result.push((await tx.query(q,p)).rows);return result;}));
 await db.query('INSERT INTO mp_users(id,username,full_name,password_hash) VALUES($1,$2,$3,$4)',[userId,'tester','TEST ONLY','TEST-NOT-USED']);
 await db.query("INSERT INTO mp_sessions(token_hash,role,user_id,username,full_name,auth_version,config_stamp,expires_at) VALUES($1,'user',$2,'tester','TEST ONLY',1,$3,now()+interval '1 hour')",[digest(token),userId,configStamp(testEnv,'user')]);
 try{
  for(const kind of ['master','edu']){
   const response=await handleMasterRequest(req(),{env:testEnv,passwordKind:kind,store,logger:()=>{},reader:async env=>({password:'TEST-'+env.HRM_PASSWORD_KIND,remainingMs:90000})});
   assert.equal(response.status,200);const data=await response.json();assert.equal(data.kind,kind);assert.equal(data.password,'TEST-'+kind);
  }
  const rows=(await db.query('SELECT action,status FROM mp_audit ORDER BY action')).rows;
  assert.deepEqual(rows,[{action:'GET_EDU',status:'issued'},{action:'GET_MASTER',status:'issued'}]);
  const history=await store.history({});assert.equal(history.items.length,2);assert.deepEqual(new Set(history.items.map(r=>r.password_kind)),new Set(['master','edu']));
  const gates=(await db.query('SELECT actor_key,busy_until<=now() AS released FROM mp_get_gate')).rows;assert.equal(gates.length,2);assert.ok(gates.every(r=>r.released));
  assert.equal(await store.deleteHistory({actorKey:'admin',username:'admin',fullName:'ADMIN'}),2);
 }finally{await db.close();}
});


test('first EDU Get can resolve its own initially empty countdown before clicking Copy',async()=>{
 const h=targetFixture('<a class="gen-pass"><span id="timer">283</span>Mật khẩu master</a><a id="edu"><span id="timerEdu"></span>Mật khẩu EDU</a>');
 try{assert.deepEqual(await resolvePasswordTarget(h.page,eduEnv),{copySelector:'#edu',timerSelector:'#timerEdu'});}finally{h.dom.window.close();}
});
