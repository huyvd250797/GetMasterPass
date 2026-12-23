import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {APP_VERSION} from './lib/app-version.mjs';
import {messages} from './extension/core.js';
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));};
test('web has independent EDU request, countdown, copy and logout clearing',async()=>{
 const html=(await readFile(new URL('./public/index.html',import.meta.url),'utf8')).replaceAll('__APP_VERSION__',APP_VERSION);
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://test.invalid'}),w=dom.window,copies=[],requests=[];let time=100000;
 w.Date.now=()=>time;Object.defineProperty(w,'performance',{value:{now:()=>time}});w.AbortSignal=AbortSignal;
 w.MasterSession={user:{id:'TEST'},csrfToken:'TEST'};w.MasterAccess={checkSession:()=>true};w.MasterNotify={success(){},error(){}};
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>copies.push(s)}});
 w.fetch=async url=>{requests.push(url);const kind=url.includes('edu-password')?'edu':'master';return {status:200,ok:true,json:async()=>({version:APP_VERSION,kind,password:'TEST-'+kind,remainingMs:kind==='edu'?60000:90000})};};
 try{
  w.eval(await readFile(new URL('./public/master.js',import.meta.url),'utf8'));
  w.document.getElementById('get').click();await flush();w.document.getElementById('edu-get').click();await flush();
  assert.deepEqual(requests,['/api/master-password','/api/edu-password']);assert.deepEqual(copies,['TEST-master','TEST-edu']);
  assert.equal(w.document.getElementById('active').hidden,false);assert.equal(w.document.getElementById('edu-active').hidden,false);
  time+=61000;w.dispatchEvent(new w.Event('pageshow'));assert.equal(w.document.getElementById('edu-active').hidden,true);assert.equal(w.document.getElementById('active').hidden,false);
  w.clearMaster();assert.equal(w.document.getElementById('active').hidden,true);assert.equal(w.document.getElementById('edu-manual').value,'');
 }finally{w.close();}
});
test('EDU popup requests/copies EDU without fetching or replacing ready Master',async()=>{
 const html=await readFile(new URL('./extension/popup.html',import.meta.url),'utf8'),script=(await readFile(new URL('./extension/popup-edu.js',import.meta.url),'utf8')).replace("import {messages} from './core.js';",'');
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://extension.invalid/popup.html'}),w=dom.window,copies=[],requests=[],listeners=[];
 let state={user:{username:'TEST'},sessionExpiresAt:Date.now()+3600000,phase:'ready',masterExpiresAt:Date.now()+90000,edu:{phase:'idle'}};
 w.chrome={runtime:{sendMessage:async msg=>{
  requests.push(msg);if(msg.action==='get')state={...state,edu:{phase:'pending',startedAt:Date.now(),step:2}};
  if(msg.action==='copy')return {ok:true,data:{kind:'edu',password:'EDU-TEST-ONLY',expiresAt:Date.now()+50000}};
  return {ok:true,data:state};
 }},storage:{onChanged:{addListener:fn=>listeners.push(fn)}}};
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>copies.push(s)}});
 try{
  w.eval('(async()=>{const messages='+JSON.stringify(messages)+';'+script+'})()');await flush();
  w.document.getElementById('edu-get').click();await flush();assert.equal(w.document.getElementById('edu-fetch-panel').hidden,false);
  state={...state,edu:{phase:'ready',expiresAt:Date.now()+60000,requestId:'EDU-ID',step:4}};for(const listener of listeners)listener({},'session');await flush();
  assert.deepEqual(copies,['EDU-TEST-ONLY']);assert.ok(requests.filter(r=>r.action==='get'||r.action==='copy').every(r=>r.kind==='edu'));
  assert.equal(state.phase,'ready');assert.equal(w.document.getElementById('edu-copy').hidden,false);
  w.document.getElementById('edu-manual').value='TEMP';state={...state,user:null,edu:{phase:'idle'}};for(const listener of listeners)listener({},'session');await flush();assert.equal(w.document.getElementById('edu-manual').value,'');
 }finally{w.close();}
});
