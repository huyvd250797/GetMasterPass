import {sourceKind} from './password-kind.mjs';
import { performance } from 'node:perf_hooks';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {hrmBrowserPool} from './browser-pool.mjs';
import { failure, step } from './hrm-errors.mjs';
import {hrmTarget} from './hrm-config.mjs';
import {recordTiming} from './get-timing.mjs';
const warmPages=new WeakMap();

export async function optimizeHrmPage(page,env={}){
 const {origin}=hrmTarget(env);
 await page.setRequestInterception(true);
 page.on('request',request=>{
  if(request.isInterceptResolutionHandled())return;
  let skip=false;
  try{skip=new URL(request.url()).origin===origin&&['image','font','media'].includes(request.resourceType());}catch{}
  // Keep documents, scripts, stylesheets, APIs and external verification resources.
  // A closed page may reject the operation; never log the request URL or error.
  try{void (skip?request.abort():request.continue()).catch(()=>{});}catch{}
 });
}

async function checkBlock(page,origin) {
  if (new URL(page.url()).origin!==origin) throw failure('LOGIN_REQUIRED','hrm_check');
  const blocked=await page.evaluate(()=>{
    const title=document.title;
    const text=document.body?.innerText||'';
    return /checking your browser|verify you are human|just a moment|automated traffic|unusual traffic/i.test(title+' '+text) ||
      !!document.querySelector('iframe[src*="recaptcha"],iframe[src*="hcaptcha"],iframe[src*="challenges.cloudflare.com"]');
  });
  if (blocked) throw failure('AUTH_BLOCKED','hrm_check');
}

// Resolve EDU from its own menu label and its own countdown. Never fall back
// to a.gen-pass/#timer for EDU: missing/ambiguous markup must fail closed.
export async function resolvePasswordTarget(page,env){
 const kind=sourceKind(env);
 if(kind==='master'&&!page.$$)return {copySelector:'a.gen-pass',timerSelector:'#timer'};
 const target=await page.evaluate(({kind,copyOverride,timerOverride})=>{
  const normalized=el=>(el.textContent||'').replace(/\d+/g,'').normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase('vi');
  const css=el=>{
   if(el.id&&document.querySelectorAll('#'+CSS.escape(el.id)).length===1)return '#'+CSS.escape(el.id);
   const parts=[];for(let n=el;n&&n.nodeType===1;n=n.parentElement){
    const tag=n.tagName.toLowerCase(),siblings=n.parentElement?Array.from(n.parentElement.children).filter(e=>e.tagName===n.tagName):[n];
    parts.unshift(tag+':nth-of-type('+(siblings.indexOf(n)+1)+')');
   }return parts.join(' > ');
  };
  let links=copyOverride?Array.from(document.querySelectorAll(copyOverride)):
   Array.from(document.querySelectorAll('a,button')).filter(el=>normalized(el)==='mật khẩu '+(kind==='edu'?'edu':'master'));
  if(kind==='master'&&!links.length)links=Array.from(document.querySelectorAll('a.gen-pass')).filter(el=>!/edu/i.test(normalized(el)));
  if(links.length!==1)return null;
  const link=links[0];
  if(kind==='edu'&&!/edu/i.test(normalized(link)))return null;
  let timers;
  if(timerOverride)timers=Array.from(document.querySelectorAll(timerOverride));
  else if(kind==='master')timers=Array.from(document.querySelectorAll('#timer'));
  else{
   const children=Array.from(link.querySelectorAll('*'));
   // A first-ever Get may have an empty counter until Copy is clicked.
   // Prefer a unique timer ID within EDU, then a counter-like text element,
   // finally an already-running numeric leaf. Never inspect Master here.
   const byId=children.filter(el=>/timer|countdown|counter/i.test(el.id||''));
   const byClass=children.filter(el=>['SPAN','DIV','STRONG','SMALL','B','TIME','OUTPUT'].includes(el.tagName)&&
    /timer|countdown|counter/i.test(el.className||'')&&/^\d{0,3}$/.test(el.textContent.trim()));
   timers=byId.length?byId:byClass.length?byClass:children.filter(el=>!el.children.length&&/^\d{1,3}$/.test(el.textContent.trim()));
  }
  if(timers.length!==1)return null;
  const counterLink=timers[0].closest('a,button');if(counterLink&&counterLink!==link)return null;
  // With auto detection, the EDU counter must belong to its selected link.
  if(kind==='edu'&&!timerOverride&&!link.contains(timers[0]))return null;
  return {copySelector:css(link),timerSelector:css(timers[0])};
 },{kind,copyOverride:kind==='edu'?env.HRM_EDU_COPY_SELECTOR:undefined,timerOverride:kind==='edu'?env.HRM_EDU_TIMER_SELECTOR:undefined});
 if(!target)throw failure(kind==='edu'?'EDU_UI_CHANGED':'HRM_UI_CHANGED','master_menu');
 return target;
}

// Normal UI login and the observed HRM Copy action. No alternate endpoint or challenge bypass.
export async function collectMaster(page,env,onStage=()=>{},{skipNavigation=false,metrics}={}) {
  const {home,origin}=hrmTarget(env);
  const run=(stage,code,work)=>{onStage(stage);return recordTiming(metrics,stage,()=>step(stage,code,work));};
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(18000);
  if(!skipNavigation)await run('hrm_navigation','HRM_CONNECTION_FAILED',async()=>{
    const response=await page.goto(home,{waitUntil:'domcontentloaded'});
    const status=response?.status();
    if (status>=400) {
      const reason=[401,403,429].includes(status)?`HTTP_${status}`:status>=500?'HTTP_5XX':'UNKNOWN';
      throw failure('HRM_ACCESS_DENIED','hrm_navigation',reason);
    }
  });
  await run('hrm_check','HRM_CONNECTION_FAILED',()=>checkBlock(page,origin));
  const login=await run('login_form','HRM_UI_CHANGED',()=>page.$('input[name="UserName"]'));
  if (login) {
    await run('login_form','HRM_UI_CHANGED',async()=>{
      await page.locator('input[name="UserName"]').fill(env.HRM_USERNAME);
      await page.locator('input[name="Password"]').fill(env.HRM_PASSWORD);
    });
    await run('login_submit','HRM_UI_CHANGED',async()=>{
      const button=await page.waitForFunction(()=>Array.from(document.querySelectorAll('button'))
        .find(e=>e.getClientRects().length && e.textContent.trim()==='Đăng nhập'));
      const element=button.asElement();
      if (!element) throw failure('HRM_UI_CHANGED','login_submit');
      await element.click();
    });
    await run('login_result','LOGIN_FAILED',async()=>{
      try {
        await page.waitForSelector('.dropdown-user > a.dropdown-toggle',{visible:true,timeout:18000});
      } catch(error) {
        await checkBlock(page,origin);
        throw error;
      }
    });
  }
  await run('hrm_check','HRM_CONNECTION_FAILED',()=>checkBlock(page,origin));
  await run('dismiss_notice','HRM_UI_CHANGED',async()=>{
    // Close the site's offered expired-password notice; never change a credential.
    const close=await page.$('#popupAddUpdatePassword #close');
    // Do not wait for a notice that may never appear after password renewal.
    if (close && await close.isVisible()) {
      await close.click();
      await page.waitForSelector('#popupAddUpdatePassword #close',{hidden:true,timeout:5000});
    }
  });
  await run('clipboard_clear','CLIPBOARD_UNAVAILABLE',async()=>{
    await page.bringToFront();
    // This is an isolated server clipboard, not the visitor's desktop clipboard.
    await page.evaluate(()=>navigator.clipboard.writeText(''));
  });
  const {copySelector,timerSelector}=await run('master_menu','HRM_UI_CHANGED',()=>resolvePasswordTarget(page,env));
  await run('master_menu','HRM_UI_CHANGED',async()=>{
    const master=await page.$(copySelector);
    if (!master) throw failure('HRM_UI_CHANGED','master_menu');
    // HRM advertises both data-hover="dropdown" and data-bs-toggle="dropdown".
    // Moving the pointer for a click can open a hover menu before the click
    // toggles it closed. Hover first, observe, then click only if still closed.
    if (!await master.isVisible()) {
      await run('master_menu_hover','HRM_UI_CHANGED',async()=>{
        const toggle=await page.waitForSelector('.dropdown-user > a.dropdown-toggle',{visible:true});
        try {await toggle.hover();} finally {await toggle.dispose();}
      });
      try {
        await page.waitForSelector(copySelector,{visible:true,timeout:1200});
      } catch(error) {
        // A click-only dropdown is a supported UI path, not a browser retry.
        if (error?.name!=='TimeoutError') throw error;
        if (!await master.isVisible()) {
          await run('master_menu_open','HRM_UI_CHANGED',()=>page.locator('.dropdown-user > a.dropdown-toggle').click());
        }
      }
    }
    await run('master_menu_visible','HRM_UI_CHANGED',()=>page.waitForSelector(copySelector,{visible:true}));
  });
  await run('master_copy','COPY_FAILED',async()=>{
    await page.locator(copySelector).click();
    await page.waitForFunction(async timerSelector=>{
      const timer=document.querySelector(timerSelector)?.textContent?.trim()||'';
      if (!/^\d{1,3}$/.test(timer) || Number(timer)<1 || Number(timer)>300) return false;
      return (await navigator.clipboard.readText()).trim().length>0;
    },{timeout:8000},timerSelector);
  });
  return run('master_read','COPY_FAILED',async()=>{
    const readStarted=performance.now();
    const data=await page.evaluate(async timerSelector=>({
      password:await navigator.clipboard.readText(),
      seconds:Number(document.querySelector(timerSelector)?.textContent?.trim())
    }),timerSelector);
    const now=performance.now();
    return {password:data.password,remainingMs:Math.floor(data.seconds*1000-(now-readStarted)),readAtMs:now,readAtWallMs:Date.now()};
  });
}

export async function prepareHrmRuntime(env,{
 loadPuppeteer=()=>import('puppeteer-core'),loadChromium=()=>import('@sparticuz/chromium'),platform=process.platform,metrics
}={}){
    const run=(stage,code,work)=>recordTiming(metrics,stage,()=>step(stage,code,work));
    const [puppeteerModule,chromiumModule]=await Promise.all([
     run('dependencies','BROWSER_UNAVAILABLE',loadPuppeteer),
     env.VERCEL==='1'&&platform==='linux'?run('dependencies','BROWSER_UNAVAILABLE',loadChromium):undefined
    ]);
    const {default:puppeteer}=puppeteerModule;
    let args,executablePath,headless;
    if (env.VERCEL==='1' && platform==='linux') {
      const {default:chromium}=chromiumModule;
      chromium.setGraphicsMode=false;
      args=chromium.args;headless='shell';
      // Explicit included bin path also works when Vercel relocates/bundles module code.
      const bin=join(process.cwd(),'node_modules','@sparticuz','chromium','bin');
      executablePath=await run('browser_binary','BROWSER_UNAVAILABLE',()=>chromium.executablePath(existsSync(bin)?bin:undefined));
    } else if (env.LOCAL_CHROME_PATH) {
      args=[];executablePath=env.LOCAL_CHROME_PATH;headless=true;
    } else {throw failure('BROWSER_UNAVAILABLE','browser_binary','FILE_MISSING');}
    return {puppeteer,args,executablePath,headless};
}

export async function readMasterFromHrm(env,{
  loadPuppeteer=()=>import('puppeteer-core'),loadChromium=()=>import('@sparticuz/chromium'),platform=process.platform,browserPool=hrmBrowserPool,runtime,prepareOnly=false,metrics
}={}) {
  const {origin}=hrmTarget(env);
  let deadline,currentStage='dependencies';
  let preparedRuntime=runtime;
  const started=performance.now();
  const run=(stage,code,work)=>{currentStage=stage;return recordTiming(metrics,stage,()=>step(stage,code,work));};
  const launch=async()=>{
    let browser;try{
    preparedRuntime??=await prepareHrmRuntime(env,{loadPuppeteer,loadChromium,platform,metrics});
    const {puppeteer,args,executablePath,headless}=preparedRuntime;
    const budget=50000-(performance.now()-started);
    if (budget<=0) throw failure('HRM_TIMEOUT',currentStage,'TIMEOUT');
    browser=await run('browser_launch','BROWSER_START_FAILED',()=>puppeteer.launch({args,executablePath,headless,
      defaultViewport:{width:1366,height:900},timeout:Math.min(15000,budget)}));
    // Grant sanitized text writes too. In Puppeteer both clipboard-read and
    // clipboard-write map to clipboardReadWrite; neither grants clipboardSanitizedWrite.
    await run('browser_permissions','BROWSER_SETUP_FAILED',()=>browser.defaultBrowserContext().overridePermissions(origin,
      ['clipboard-read','clipboard-write','clipboard-sanitized-write']));
    return browser;
    }catch(error){await browser?.close().catch(()=>{});throw error;}
  };
  try{return await browserPool.run(env,launch,async(browser,reused)=>{
    // Local startup only: do not create a page or contact HRM while the DB
    // lease is pending. The actual reader borrows this same browser afterward.
    if(prepareOnly)return preparedRuntime;
    const retain=env.VERCEL==='1'&&env.HRM_BROWSER_REUSE!=='0'&&env.HRM_PAGE_REUSE!=='0';
    let page=retain?warmPages.get(browser):undefined,skipNavigation=false,keep=false;
    const observe=(stage,work)=>run(stage,'BROWSER_SETUP_FAILED',work);
    try{
     // A failed/slow probe falls back to a fresh page, never cancels this Get.
     if(page){
      let probeTimer;
      try{skipNavigation=await observe('browser_probe',()=>Promise.race([
       Promise.resolve().then(()=>!page.isClosed?.()&&page.evaluate(origin=>
        location.origin===origin&&!document.querySelector('input[name="UserName"]')&&
        !!document.querySelector('.dropdown-user > a.dropdown-toggle')&&(!!document.querySelector('a.gen-pass')||Array.from(document.querySelectorAll('a')).some(e=>/mật\s*khẩu\s*edu/i.test(e.textContent))),origin)),
       new Promise((_,reject)=>{probeTimer=setTimeout(()=>reject(new Error('Probe timeout')),1500);})
      ]));}catch{}finally{clearTimeout(probeTimer);}
      if(!skipNavigation){warmPages.delete(browser);try{void page.close().catch(()=>{});}catch{}page=undefined;}
     }
     if(!page){
      page=await run('browser_page','BROWSER_SETUP_FAILED',()=>browser.newPage());
      if(env.HRM_LIGHTWEIGHT_BROWSER!=='0')await run('browser_page','BROWSER_SETUP_FAILED',()=>optimizeHrmPage(page,env));
     }
     const result=await Promise.race([
      collectMaster(page,env,stage=>{currentStage=stage;},{skipNavigation,metrics}),
      // Preserve v2.6.3's 50s reader budget; no new 40s request deadline.
      new Promise((_,reject)=>{deadline=setTimeout(()=>reject(failure('HRM_TIMEOUT',currentStage,'TIMEOUT')),Math.max(1,50000-(performance.now()-started)));})
     ]);
     if(retain){warmPages.set(browser,page);keep=true;}
     return result;
    }finally{
     clearTimeout(deadline);
     if(!keep){warmPages.delete(browser);if(page?.close)await run('browser_page','BROWSER_SETUP_FAILED',()=>page.close());}
    }
  });}finally{clearTimeout(deadline);}
}

export async function prepareHrmReader(env,options={}){
 // A healthy pooled browser needs no import, binary preparation or launch.
 // With reuse disabled, prepare only the runtime to avoid launching twice.
 if(env.VERCEL==='1'&&env.HRM_BROWSER_REUSE!=='0')return readMasterFromHrm(env,{...options,prepareOnly:true});
 return prepareHrmRuntime(env,options);
}
