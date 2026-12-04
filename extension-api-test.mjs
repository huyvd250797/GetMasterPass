import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {handleExtensionRequest,sealExtensionToken,openExtensionToken} from './lib/extension-api.mjs';
import {handleAuthRequest,handleAdminRequest} from './lib/auth-api.mjs';
import {handleMasterRequest} from './lib/master-api.mjs';
import {createStore} from './lib/store.mjs';
import {APP_VERSION} from './lib/app-version.mjs';
import {testEnv,token} from './test-support/auth-fixture.mjs';
const id='a'.repeat(32),otherId='b'.repeat(32),origin='https://master-test.invalid';
const env={...testEnv,CHROME_EXTENSION_IDS:id};
const request=(action,bearer='',extra={},body={})=>new Request(origin+'/api/extension',{method:'POST',headers:{Origin:'chrome-extension://'+id,'X-Extension-Id':id,'X-App-Version':APP_VERSION,'Content-Type':'application/json',Authorization:'Bearer '+bearer,...extra},body:JSON.stringify({action,...body})});
const web=(action,body={},cookie='',csrf='')=>new Request(origin+'/api/'+action,{method:'POST',headers:{Origin:origin,'X-Master-Request':'1','X-App-Version':APP_VERSION,'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':csrf},body:JSON.stringify(body)});
test('extension token is encrypted, authenticated and bound to extension ID, app origin and server key',()=>{
 const wrapped=sealExtensionToken(token,env,id,origin);assert.doesNotMatch(wrapped,new RegExp(token));assert.equal(openExtensionToken(wrapped,env,id,origin),token);
 for(const [value,e,i,o]of [[wrapped,env,otherId,origin],[wrapped,env,id,'https://other.invalid'],[wrapped,{...env,SESSION_SECRET:'changed-key'},id,origin],[wrapped.slice(0,-5)+'AAAAA',env,id,origin],[token,env,id,origin]])assert.throws(()=>openExtensionToken(value,e,i,o),e=>e.appCode==='UNAUTHENTICATED');
});
test('extension route denies unknown origins, ID mismatch, stale version, unknown actions and malformed bodies before data access',async()=>{
 let calls=0;const options={env,loadStore:async()=>{calls++;throw 0;}};
 for(const [r,status]of [[request('login','',{Origin:'https://evil.invalid'}),403],[request('login','',{Origin:'chrome-extension://'+otherId}),403],[request('login','',{'X-Extension-Id':otherId}),403],[request('login','',{'X-App-Version':'2.6.0'}),409],[request('create'),400],[request('session'),401],[request('login','',{}, {password:'x'.repeat(9000)}),400]]){
  const response=await handleExtensionRequest(r,options);assert.equal(response.status,status);assert.equal(response.headers.get('set-cookie'),null);
 }
 assert.equal(calls,0);assert.equal((await handleExtensionRequest(request('login'),{...options,env:{...env,CHROME_EXTENSION_IDS:''}})).status,403);
});
test('CORS preflight allows only configured extensions and POST without issuing credentials',async()=>{
 const req=new Request(origin+'/api/extension',{method:'OPTIONS',headers:{Origin:'chrome-extension://'+id,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,authorization,x-app-version,x-extension-id'}});
 const result=await handleExtensionRequest(req,{env});assert.equal(result.status,204);assert.equal(result.headers.get('access-control-allow-origin'),'chrome-extension://'+id);assert.equal(result.headers.get('access-control-allow-credentials'),null);
 assert.equal((await handleExtensionRequest(new Request(req,{headers:{Origin:'https://evil.invalid','Access-Control-Request-Method':'POST'}}),{env})).status,403);
});
test('extension PostgreSQL integration shares accounts, policy, Get audit, revocation and retains strict web auth',async t=>{
 const db=new PGlite();await db.exec(await readFile(new URL('./database/schema.sql',import.meta.url),'utf8'));
 const store=createStore(async(q,p=[])=>{return (await db.query(q,p)).rows;},statements=>db.transaction(async tx=>{const results=[];for(const [q,p]of statements)results.push((await tx.query(q,p)).rows);return results;}));
 const options={env,store,logger:()=>{}};let bearer,userId,admin,csrf,masterCalls=0;
 const reader=async()=>{masterCalls++;return {password:'TEST-EXT-MASTER-ONLY',remainingMs:90000};};
 async function login(){
  const r=await handleExtensionRequest(request('login','',{}, {username:'tester',password:'TEST-PASSWORD-ONLY'}),options);assert.equal(r.status,200);assert.equal(r.headers.get('set-cookie'),null);const data=await r.json();assert.equal(data.csrfToken,undefined);bearer=data.extensionToken;return data;
 }
 async function get(customReader=reader){const r=await handleExtensionRequest(request('get',bearer),{...options,reader:customReader});assert.equal(r.headers.get('access-control-allow-origin'),'chrome-extension://'+id);const lines=(await r.text()).trim().split('\n').map(JSON.parse);return lines.at(-1);}
 try{
  const ar=await handleAuthRequest(web('auth',{action:'login',username:'admin',password:env.ADMIN_PASSWORD}),options);admin=ar.headers.get('set-cookie').split(';')[0];csrf=(await ar.json()).csrfToken;
  assert.equal((await handleAdminRequest(web('admin',{action:'set_session_hours',hours:1},admin,csrf),options)).status,200);
  assert.equal((await handleAdminRequest(web('admin',{action:'create',username:'tester',fullName:'TEST PERSON',password:'TEST-PASSWORD-ONLY'},admin,csrf),options)).status,201);
  const data=await login();userId=data.user.id;assert.ok(data.sessionRemainingMs<=3600000&&data.sessionRemainingMs>3590000);
  await t.test('failed login does not return an extension token',async()=>{const r=await handleExtensionRequest(request('login','',{}, {username:'tester',password:'WRONG-ONLY'}),options);assert.equal(r.status,401);assert.equal((await r.json()).extensionToken,undefined);});
  await t.test('streamed Get uses existing audited reader and safe progress; session endpoint never exposes CSRF',async()=>{
   const result=await get();assert.equal(result.status,200);assert.equal(result.data.password,'TEST-EXT-MASTER-ONLY');assert.equal(masterCalls,1);
   const rows=await store.query("SELECT * FROM mp_audit WHERE action='GET_MASTER'");assert.equal(rows.length,1);assert.equal(rows[0].actor_key,userId);assert.equal(rows[0].status,'issued');assert.doesNotMatch(JSON.stringify(rows),/TEST-EXT-MASTER/);
   const sr=await handleExtensionRequest(request('session',bearer),options);assert.equal(sr.status,200);assert.equal((await sr.json()).csrfToken,undefined);
  });
  await t.test('native web endpoints reject extension origin and bearer-only authentication',async()=>{
   const r=await handleMasterRequest(new Request(origin+'/api/master-password',{method:'POST',headers:{Origin:'chrome-extension://'+id,Authorization:'Bearer '+bearer,'X-Master-Request':'1','X-App-Version':APP_VERSION}}),{...options,reader});assert.equal(r.status,403);
   const r2=await handleAuthRequest(new Request(origin+'/api/auth',{headers:{Authorization:'Bearer '+bearer}}),options);assert.equal(r2.status,401);
  });
  await t.test('logout revokes underlying database session',async()=>{
   assert.equal((await handleExtensionRequest(request('logout',bearer),options)).status,200);assert.equal((await handleExtensionRequest(request('session',bearer),options)).status,401);await login();
  });
  await t.test('expired session, account lock and password reset invalidate extension credentials',async()=>{
   await store.query("UPDATE mp_sessions SET expires_at=now()-interval '1 second' WHERE user_id=$1",[userId]);assert.equal((await handleExtensionRequest(request('session',bearer),options)).status,401);await login();
   await handleAdminRequest(web('admin',{action:'toggle',id:userId,active:false},admin,csrf),options);assert.equal((await handleExtensionRequest(request('session',bearer),options)).status,401);
   await handleAdminRequest(web('admin',{action:'toggle',id:userId,active:true},admin,csrf),options);await login();
   await handleAdminRequest(web('admin',{action:'reset',id:userId,password:'TEST-PASSWORD-ONLY'},admin,csrf),options);assert.equal((await handleExtensionRequest(request('session',bearer),options)).status,401);await login();
  });
  await t.test('logout during Get prevents late master delivery',async()=>{
   await store.query("UPDATE mp_get_gate SET started_at=now()-interval '20 seconds',busy_until=now()-interval '1 second'");
   let finish,started;const waiting=new Promise(r=>started=r);
   const result=get(async()=>{started();return new Promise(r=>finish=r);});await waiting;
   await handleExtensionRequest(request('logout',bearer),options);finish({password:'NEVER-DELIVER-THIS-SECRET',remainingMs:90000});
   const data=await result;assert.equal(data.status,401);assert.doesNotMatch(JSON.stringify(data),/NEVER-DELIVER/);
  });
 }finally{await db.close();}
});

test('permissioned Chrome requests without Origin still require configured ID and a valid extension token',async()=>{
 const headers={'X-Extension-Id':id,'X-App-Version':APP_VERSION,'Content-Type':'application/json'};
 const req=new Request(origin+'/api/extension',{method:'POST',headers,body:JSON.stringify({action:'session'})});
 assert.equal((await handleExtensionRequest(req,{env})).status,401);
 const bad=new Request(origin+'/api/extension',{method:'POST',headers:{...headers,'X-Extension-Id':otherId},body:JSON.stringify({action:'session'})});
 assert.equal((await handleExtensionRequest(bad,{env})).status,403);
});
