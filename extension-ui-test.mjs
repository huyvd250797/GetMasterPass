import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {messages} from './extension/core.js';
const html=await readFile(new URL('./extension/popup.html',import.meta.url),'utf8');
const script=(await readFile(new URL('./extension/popup.js',import.meta.url),'utf8')).replace(/^import[^\n]+\n/,'');
const flush=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));};
async function setup(){
 const dom=new JSDOM(html,{url:'https://extension.test/popup.html',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
 let state={configured:true,base:'https://app.test',user:null,phase:'idle',step:0},listener,copies=[],requests=[],timers=[];
 const sendMessage=async m=>{requests.push(m);if(m.action==='login')state={...state,user:{fullName:'TEST USER',username:'tester',role:'user'},sessionExpiresAt:Date.now()+3600000};if(m.action==='get')state={...state,phase:'pending',startedAt:Date.now(),step:2};if(m.action==='copy')return {ok:true,data:{password:'TEST-ONLY-MASTER',expiresAt:Date.now()+90000}};if(m.action==='logout')state={...state,user:null,phase:'idle',masterExpiresAt:null};return {ok:true,data:state};};
 w.chrome={runtime:{sendMessage,openOptionsPage:async()=>{}},storage:{onChanged:{addListener:fn=>listener=fn}},tabs:{create:async()=>{}}};
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>copies.push(s)}});
 w.setInterval=fn=>{timers.push(fn);return timers.length;};w.clearInterval=()=>{};
 w.eval('(async()=>{const messages='+JSON.stringify(messages)+';'+script+'})()');await flush();
 return {dom,w,$:id=>w.document.getElementById(id),copies,requests,ready:async()=>{state={...state,phase:'ready',step:4,masterExpiresAt:Date.now()+89000,durationMs:27000,requestId:'TEST-ID'};listener({},'session');await flush();},change:async patch=>{state={...state,...patch};listener({},'session');await flush();},tick:()=>timers.forEach(fn=>fn())};
}
test('extension popup logs in, masks/clears password, Get auto-copies once and Copy again does not Get',async()=>{
 const h=await setup();try{
  assert.equal(h.$('login').hidden,false);assert.equal(h.$('remember'),null);h.$('username').value='tester';h.$('password').value='TEST-PASSWORD';h.$('password-toggle').click();assert.equal(h.$('password').type,'text');
  h.$('login-form').dispatchEvent(new h.w.Event('submit',{cancelable:true}));await flush();assert.equal(h.$('password').value,'');assert.equal(h.$('password').type,'password');assert.equal(h.$('workspace').hidden,false);
  h.$('get').click();await flush();assert.equal(h.$('fetch-panel').hidden,false);assert.equal(h.$('get').disabled,true);
  await h.ready();assert.deepEqual(h.copies,['TEST-ONLY-MASTER']);assert.match(h.$('duration').textContent,/27 giây/);assert.equal(h.$('ready-panel').hidden,false);
  h.$('copy').click();await flush();assert.equal(h.copies.length,2);assert.equal(h.requests.filter(r=>r.action==='get').length,1);
  h.$('logout').click();await flush();assert.equal(h.$('workspace').hidden,true);assert.equal(h.$('manual').value,'');
 }finally{h.dom.window.close();}
});
test('error disclosure is closed, technical text is plain text and retry is available',async()=>{
 const h=await setup();try{
  await h.change({user:{fullName:'<script>TEST</script>',username:'tester',role:'user'},sessionExpiresAt:Date.now()+3600000,phase:'error',error:'HRM_TIMEOUT',errorText:messages.HRM_TIMEOUT,details:'error: HRM_TIMEOUT\nrequestId: TEST-ID'});
  assert.equal(h.$('get').textContent,'Thử lại');assert.equal(h.$('error-details').hidden,false);assert.equal(h.$('error-details').open,false);assert.equal(h.$('who').querySelector('script'),null);assert.match(h.$('notice').textContent,/HRM/);
 }finally{h.dom.window.close();}
});
