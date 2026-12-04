import {createCompanion,messages} from './core.js';
const companion=createCompanion({chrome});
const trusted=sender=>sender.id===chrome.runtime.id&&[chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('options.html')].includes(sender.url);
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(!trusted(sender))return false;
 (async()=>{
  switch(message?.action){
   case 'state':return companion.snapshot();
   case 'refresh':return companion.refresh();
   case 'login':return companion.login(message.username,message.password,message.remember);
   case 'logout':return companion.logout();
   case 'configure':return companion.configure(message.base);
   case 'get':return companion.startGet();
   case 'copy':return companion.copy();
   default:throw new Error('FAILED');
  }
 })().then(data=>respond({ok:true,data})).catch(e=>respond({ok:false,error:companion.error(e),message:messages[companion.error(e)]}));
 return true;
});
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='master-expiry')void companion.expire();});
async function arm(){await companion.snapshot();await chrome.alarms.create('master-expiry',{periodInMinutes:.5});}
chrome.runtime.onInstalled.addListener(()=>{void arm();});
chrome.runtime.onStartup.addListener(()=>{void arm();});
void arm();
