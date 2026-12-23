import {createCompanion,messages} from './core.js';
import {createExpiryScheduler,EXPIRY_ALARM} from './expiry.js';
const expiry=createExpiryScheduler({chrome,expire:()=>companion.expire()});
const companion=createCompanion({chrome,onState:state=>expiry.sync(state)});
const trusted=sender=>sender.id===chrome.runtime.id&&[chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('options.html')].includes(sender.url);
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(!trusted(sender))return false;
 (async()=>{
  switch(message?.action){
   case 'state':return companion.snapshot();
   case 'refresh':return companion.refresh();
   case 'login':return companion.login(message.username,message.password);
   case 'logout':return companion.logout();
   case 'configure':return companion.configure(message.base);
   case 'get':return companion.startGet(message.kind??'master');
   case 'copy':return companion.copy({kind:message.kind??'master',auto:message.auto===true,requestId:message.requestId});
   default:throw new Error('FAILED');
  }
 })().then(data=>respond({ok:true,data})).catch(e=>respond({ok:false,error:companion.error(e),message:messages[companion.error(e)]}));
 return true;
});
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===EXPIRY_ALARM)void companion.expire().catch(()=>{});});
// Restoring state repaints stale badges and re-creates the deadline alarm.
async function arm(){await companion.snapshot();}
chrome.runtime.onInstalled.addListener(()=>{void arm();});
chrome.runtime.onStartup.addListener(()=>{void arm();});
void arm();
