// Local Chromium integration; fixture navigation latency is deliberately 350ms.
// Results demonstrate avoided work, not production HRM timings.
import https from 'node:https';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import {readMasterFromHrm} from '../lib/hrm-browser.mjs';
import {createBrowserPool} from '../lib/browser-pool.mjs';
const tmp=await mkdtemp(join(tmpdir(),'master-speed-'));
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(tmp,'key.pem'),'-out',join(tmp,'cert.pem'),'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
let visits=0,copies=0,launches=0,browser;
const server=https.createServer({key:await readFile(join(tmp,'key.pem')),cert:await readFile(join(tmp,'cert.pem'))},(req,res)=>{
 if(req.url==='/copy'){copies++;res.end('ok');return;}
 if(req.url!=='/HeThong'){res.writeHead(404);res.end();return;}
 visits++;setTimeout(()=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><title>Local HRM fixture</title>
 <form><input name="UserName"><input name="Password" type="password"><button>Đăng nhập</button></form>
 <div class="dropdown-user" hidden><a href="#" class="dropdown-toggle">Profile</a><a href="#" class="gen-pass">Copy master</a></div><span id="timer">90</span>
 <script>
 document.querySelector('form').onsubmit=e=>{e.preventDefault();e.target.remove();document.querySelector('.dropdown-user').hidden=false;};
 document.querySelector('.dropdown-toggle').onclick=e=>e.preventDefault();
 document.querySelector('.gen-pass').onclick=async e=>{e.preventDefault();await fetch('/copy');await navigator.clipboard.writeText('LOCAL-ONLY-MASTER');};
 </script>`);},350);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const env={VERCEL:'1',HRM_URL:`https://127.0.0.1:${server.address().port}/HeThong`,HRM_USERNAME:'LOCAL-ONLY',HRM_PASSWORD:'LOCAL-ONLY'};
const pool=createBrowserPool(),path=await chromium.executablePath();
const runtime={puppeteer:{launch:async options=>{launches++;browser=await puppeteer.launch({...options,args:[...chromium.args,'--ignore-certificate-errors'],acceptInsecureCerts:true});return browser;}},executablePath:path,headless:'shell',args:chromium.args};
const samples={};
async function read(label,extra={}){
 const metrics={},at=performance.now();const result=await readMasterFromHrm({...env,...extra},{browserPool:pool,runtime,metrics});
 assert.equal(result.password,'LOCAL-ONLY-MASTER');samples[label]={elapsedMs:Math.round(performance.now()-at),stages:metrics};
}
try{
 await read('cold');await read('warm1');await read('warm2');
 assert.equal(visits,1);assert.equal(copies,3);assert.equal(launches,1);
 assert.equal(samples.warm1.stages.hrm_navigation,undefined);assert.equal(samples.warm1.stages.login_submit,undefined);
 const page=(await browser.pages()).find(p=>p.url()===env.HRM_URL);
 await page.evaluate(()=>document.querySelector('.gen-pass').remove());await read('recovered');assert.equal(visits,2);
 await read('reload1',{HRM_PAGE_REUSE:'0'});await read('reload2',{HRM_PAGE_REUSE:'0'});
 assert.equal(visits,4);assert.equal(copies,6);assert.equal(launches,1);
 console.log(JSON.stringify({result:'PASS',fixtureNavigationDelayMs:350,visits,copies,launches,samples},null,2));
}finally{await pool.clear();await new Promise(r=>server.close(r));await rm(tmp,{recursive:true,force:true});}
