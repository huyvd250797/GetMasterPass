// Local-only integration/visual test. Uses a temporary extension copy with the
// loopback test host pre-authorized, never changes the deliverable manifest.
import puppeteer from 'puppeteer-core';
import {mkdtemp,cp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import https from 'node:https';
import {Readable} from 'node:stream';
import assert from 'node:assert/strict';
import {handleExtensionRequest} from '../lib/extension-api.mjs';
import {configStamp} from '../lib/security.mjs';
import {APP_VERSION} from '../lib/app-version.mjs';
const tmp=await mkdtemp(join(tmpdir(),'master-extension-test-'));
let browser,server;const sessions=new Map(),audit=[];let reads=0,finishRead;
const env={VERCEL:'1',ADMIN_USERNAME:'admin',ADMIN_PASSWORD:'LOCAL-TEST-ONLY-ADMIN-123',SESSION_SECRET:'LOCAL-TEST-ONLY-KEY-'.repeat(3),HRM_USERNAME:'LOCAL-TEST',HRM_PASSWORD:'LOCAL-TEST'};
const store={
 rate:async()=>true,
 loginSession:async(data,actor)=>{const expiresAt=new Date(Date.now()+3600000).toISOString();sessions.set(data.hash,{role:actor.role,username:actor.username,full_name:actor.fullName,config_stamp:configStamp(env,actor.role),expires_at:expiresAt});return {expiresAt,remainingMs:3600000};},
 session:async hash=>{const row=sessions.get(hash);return row?{...row,session_remaining_ms:Date.parse(row.expires_at)-Date.now()}:null;},
 logout:async actor=>{sessions.delete(actor.tokenHash);},event:async()=>{},beginGet:async()=>true,finishGet:async(_actor,id,status)=>audit.push({id,status})
};
try{
 const ext=join(tmp,'extension');await cp(new URL('../extension/',import.meta.url),ext,{recursive:true});
 const manifest=JSON.parse(await readFile(join(ext,'manifest.json'),'utf8'));manifest.host_permissions=['https://localhost/*'];await writeFile(join(ext,'manifest.json'),JSON.stringify(manifest));
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(tmp,'key.pem'),'-out',join(tmp,'cert.pem'),'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 server=https.createServer({key:await readFile(join(tmp,'key.pem')),cert:await readFile(join(tmp,'cert.pem'))},async(req,res)=>{
  try{
   if(req.url!=='/api/extension'){res.writeHead(404);res.end();return;}
   const init={method:req.method,headers:req.headers};if(req.method==='POST'){init.body=Readable.toWeb(req);init.duplex='half';}
   const request=new Request(base+req.url,init);
   const result=await handleExtensionRequest(request,{env,store,logger:()=>{},reader:async()=>{reads++;return new Promise(r=>finishRead=()=>r({password:'LOCAL-TEST-MASTER',remainingMs:90000}));}});
   res.writeHead(result.status,Object.fromEntries(result.headers));res.flushHeaders();
   if(result.body)for await(const chunk of Readable.fromWeb(result.body))res.write(chunk);res.end();
  }catch(e){res.writeHead(500);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='https://localhost:'+server.address().port;
 browser=await puppeteer.launch({executablePath:process.env.EXTENSION_BROWSER_PATH||'/usr/bin/chromium',headless:true,enableExtensions:[ext],args:['--no-sandbox','--ignore-certificate-errors','--disable-dev-shm-usage'],acceptInsecureCerts:true});
 const worker=await (await browser.waitForTarget(t=>t.type()==='service_worker'&&t.url().endsWith('/background.js'),{timeout:15000})).worker();
 const id=new URL(worker.url()).host;env.CHROME_EXTENSION_IDS=id;
 const options=await browser.newPage();await options.goto('chrome-extension://'+id+'/options.html');
 const errors=[];options.on('pageerror',e=>errors.push(e.message));
 await options.type('#base',base);await options.click('#save');await options.waitForFunction(()=>document.getElementById('notice').textContent.includes('Đã lưu kết nối'));
 let page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('chrome-extension://'+id+'/popup.html');await page.setViewport({width:376,height:700});
 await page.waitForSelector('#login:not([hidden])');await page.type('#username','admin');await page.type('#password',env.ADMIN_PASSWORD);await page.click('#remember');await page.click('#login-submit');await page.waitForSelector('#workspace:not([hidden])');
 const output=process.env.EXTENSION_SCREENSHOT_DIR;if(output)await mkdir(output,{recursive:true});
 if(output)await page.screenshot({path:join(output,'extension-idle.png'),fullPage:true});
 await page.click('#get');await page.waitForSelector('#fetch-panel:not([hidden])');
 // The popup closes while fetch is active. Reopen the real UI; no second Get.
 await page.close();page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('chrome-extension://'+id+'/popup.html');await page.setViewport({width:376,height:700});await page.waitForSelector('#fetch-panel:not([hidden])');assert.equal(reads,1);
 if(output)await page.screenshot({path:join(output,'extension-pending.png'),fullPage:true});
 finishRead();await page.waitForSelector('#ready-panel:not([hidden])');assert.equal(reads,1);assert.equal(audit[0].status,'issued');
 await page.click('#copy');await page.waitForFunction(()=>document.getElementById('notice').textContent.includes('Đã copy master'));
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'LOCAL-TEST-MASTER');
 if(output)await page.screenshot({path:join(output,'extension-ready.png'),fullPage:true});
 const snap=await page.evaluate(async()=>chrome.runtime.sendMessage({action:'state'}));assert.doesNotMatch(JSON.stringify(snap),/LOCAL-TEST-MASTER|ext1|SESSION/);
 await page.click('#logout');await page.waitForSelector('#login:not([hidden])');assert.equal(sessions.size,0);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: actual Chrome options, login, popup close/reopen during Get, one backend read, audited result, clipboard Copy, logout and no page errors.');
}finally{await browser?.close();await new Promise(r=>server?server.close(r):r());await rm(tmp,{recursive:true,force:true});}
