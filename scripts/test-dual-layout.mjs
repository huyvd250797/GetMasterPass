// Layout smoke check with local static fixture state; no account or HRM access.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:'shell'});
try{
 const page=await browser.newPage();
 for(const type of ['web','extension']){
  const prefix=type==='web'?'public/':'extension/';
  let html=await readFile(new URL('../'+prefix+(type==='web'?'index.html':'popup.html'),import.meta.url),'utf8');
  const css=await readFile(new URL('../'+prefix+(type==='web'?'styles.css':'ui.css'),import.meta.url),'utf8');
  html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]+rel="stylesheet"[^>]*>/g,'<style>'+css+'</style>');
  for(const width of type==='web'?[1200,390]:[376]){
   await page.setViewport({width,height:900});await page.setContent(html);
   await page.evaluate(type=>{
    const $=id=>document.getElementById(id);$('workspace').hidden=false;
    if(type==='web'){$('login-panel').hidden=true;document.querySelector('main').classList.add('wide');}
    else{
     $('setup').hidden=true;$('login').hidden=true;$('ready-panel').hidden=false;$('idle-panel').hidden=true;$('get').hidden=true;$('copy').hidden=false;
     $('who').textContent='TEST USER';$('seconds').textContent='283';$('lifetime').value=283;
    }
   },type);
   const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,edu:document.getElementById('edu-get').getBoundingClientRect().width}));
   assert.ok(geometry.scroll<=width+1,JSON.stringify({type,...geometry}));assert.ok(geometry.edu>40);
   if(type==='extension')await page.screenshot({path:'/tmp/edu-popup-layout.png',fullPage:true});
  }
 }
 console.log('PASS: dual web cards fit desktop/mobile; extension fits 376px without horizontal overflow.');
}finally{await browser.close();}
