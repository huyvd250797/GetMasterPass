import {messages} from './core.js';
const $=id=>document.getElementById('edu-'+id);
let state=null,root=null,autoCopy=false,busy=false,lastReady='',manualExpiry=0,noticeTimer;
const born=Date.now(),mono=performance.now();let seen=born;
const now=()=>seen=Math.max(seen,Date.now(),born+performance.now()-mono);
async function send(action,extra={}){const result=await chrome.runtime.sendMessage({action,kind:'edu',...extra});if(!result?.ok)throw new Error(result?.error||'FAILED');return result.data;}
function notice(text,type=''){clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').className='notice '+type;if(type==='success')noticeTimer=setTimeout(()=>{$('notice').textContent='';},3500);}
function clearManual(){$('manual').value='';$('manual-panel').hidden=true;manualExpiry=0;}
function tick(){
 if(!state)return;const t=now();if(manualExpiry&&manualExpiry<=t)clearManual();
 if(!root?.user||root.sessionExpiresAt<=t){clearManual();$('copy').disabled=true;return;}
 if(state.phase==='pending'){
  const elapsed=Math.max(0,t-state.startedAt);$('elapsed').textContent=Math.floor(elapsed/1000)+' giây';
  const percent=Math.min(99,Math.floor(state.step>=3?95:30+60*(1-Math.exp(-elapsed/20000))));$('percent').textContent=percent+'%';$('fetch-progress').value=percent;
 }
 if(state.expiresAt){const seconds=Math.max(0,Math.floor((state.expiresAt-t)/1000));$('seconds').textContent=String(seconds);$('lifetime').value=seconds;if(seconds<=0){clearManual();$('copy').disabled=true;void update();}}
}
async function copy(auto=false){
 if(busy)return;busy=true;$('copy').disabled=true;
 try{
  const result=await send('copy',{auto,requestId:state?.requestId});
  if(result.kind!=='edu'||!root?.user||result.expiresAt<=now())throw new Error('EDU_EXPIRED');
  try{await navigator.clipboard.writeText(result.password);notice('Đã copy mật khẩu EDU.','success');clearManual();}
  catch{manualExpiry=result.expiresAt;$('manual').value=result.password;$('manual-panel').hidden=false;$('manual').focus();$('manual').select();notice('Chrome chưa copy được. Chọn mã EDU rồi nhấn Ctrl+C.','error');}
 }catch(e){clearManual();notice(messages[e.message]||messages.FAILED,'error');await update();}
 finally{busy=false;$('copy').disabled=false;}
}
function render(next){
 root=next;const old=state;state=next.edu||{phase:'idle'};
 const ready=!!next.user&&state.phase==='ready'&&state.expiresAt>now();
 $('ready-panel').hidden=!ready;$('copy').hidden=!ready;$('copy').disabled=busy;
 $('fetch-panel').hidden=state.phase!=='pending';$('idle-panel').hidden=ready||state.phase==='pending';
 $('get').hidden=ready;$('get').disabled=busy||state.phase==='pending';$('get').textContent=state.phase==='pending'?'Đang lấy EDU…':state.phase==='error'?'Thử lại EDU':'Get & Copy EDU';
 $('stage').textContent=['Chuẩn bị yêu cầu…','Đang xử lý yêu cầu…','Đang lấy EDU…','Đang hoàn tất…'][Math.min(3,state.step||0)];
 $('duration').hidden=!Number.isFinite(state.durationMs);$('duration').textContent=(state.phase==='error'?'Thời gian xử lý: ':'Đã Get EDU trong ')+Math.floor((state.durationMs||0)/1000)+' giây';
 $('error-details').hidden=!state.details;$('error-text').textContent=state.details||'';
 if(state.phase==='error'&&old?.error!==state.error){autoCopy=false;notice(state.errorText||messages[state.error]||messages.FAILED,'error');}
 if(!ready)clearManual();if(!next.user){autoCopy=false;notice('');}
 tick();if(ready&&autoCopy&&lastReady!==state.requestId){autoCopy=false;lastReady=state.requestId;void copy(true);}
}
async function update(){try{render(await send('state'));}catch(e){notice(messages[e.message]||messages.FAILED,'error');}}
$('get').addEventListener('click',async()=>{if(busy)return;autoCopy=true;notice('');try{render(await send('get'));}catch(e){autoCopy=false;notice(messages[e.message]||messages.FAILED,'error');await update();}});
$('copy').addEventListener('click',()=>copy(false));
chrome.storage.onChanged.addListener((_changes,area)=>{if(area==='session')void update();});
const timer=setInterval(tick,250);window.addEventListener('pagehide',()=>{clearInterval(timer);clearTimeout(noticeTimer);clearManual();});
await update();
