import {messages} from './core.js';
const $=id=>document.getElementById(id);let state=null,autoCopy=false,busy=false,lastReady='',timer,noticeTimer,manualExpiry=0;
let wallAnchor=Date.now(),monoAnchor=performance.now(),lastNow=wallAnchor;
const now=()=>lastNow=Math.max(lastNow,Date.now(),wallAnchor+performance.now()-monoAnchor);
async function send(action,extra={}){const result=await chrome.runtime.sendMessage({action,...extra});if(!result?.ok)throw Object.assign(new Error(result?.error||'FAILED'),{friendly:result?.message});return result.data;}
function notice(text,type=''){clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').className='notice '+type;if(type==='success')noticeTimer=setTimeout(()=>{$('notice').textContent='';},3500);}
function error(e){notice(e.friendly||messages[e.message]||messages.FAILED,'error');}
function hidePassword(){$('password').type='password';$('password-toggle').textContent='Hiện';$('password-toggle').setAttribute('aria-label','Hiện mật khẩu');$('password-toggle').setAttribute('aria-pressed','false');}
function clearManual(){$('manual').value='';$('manual-panel').hidden=true;manualExpiry=0;}
function tick(){
 if(!state)return;const time=now();
 if(manualExpiry&&time>=manualExpiry)clearManual();
 if(state.user&&state.sessionExpiresAt<=time){clearManual();void update('state');return;}
 if(state.phase==='pending'){
  const elapsed=Math.max(0,time-state.startedAt);$('elapsed').textContent=Math.floor(elapsed/1000)+' giây';
  const percent=Math.min(99,Math.floor(state.step>=3?95:state.step===2?30+60*(1-Math.exp(-elapsed/20000)):state.step===1?15+10*(1-Math.exp(-elapsed/6000)):3+9*(1-Math.exp(-elapsed/5000))));
  $('percent').textContent=percent+'%';$('fetch-progress').value=percent;
 }
 if(state.masterExpiresAt){
  const seconds=Math.max(0,Math.floor((state.masterExpiresAt-time)/1000));$('seconds').textContent=String(seconds);$('lifetime').value=seconds;
  if(seconds<=0){clearManual();$('copy').disabled=true;void update('state');}
 }
}
function render(next){
 const previous=state;state=next;
 $('setup').hidden=state.configured;$('login').hidden=!state.configured||!!state.user;$('workspace').hidden=!state.user;
 $('who').textContent=state.user?.fullName||'';$('username-display').textContent=state.user?.username||'';
 const ready=state.phase==='ready'&&state.masterExpiresAt>now()&&!!state.user;
 $('ready-panel').hidden=!ready;$('copy').hidden=!ready;$('copy').disabled=busy;
 $('fetch-panel').hidden=state.phase!=='pending';$('idle-panel').hidden=ready||state.phase==='pending';
 $('get').hidden=ready;$('get').disabled=busy||state.phase==='pending';$('get').textContent=state.phase==='pending'?'Đang lấy master…':state.phase==='error'?'Thử lại':'Get & Copy';
 $('stage').textContent=['Chuẩn bị yêu cầu…','Đang xử lý yêu cầu…','Đang lấy mật khẩu…','Đang hoàn tất…'][Math.min(3,state.step)];
 $('duration').hidden=!Number.isFinite(state.durationMs);$('duration').textContent=(state.phase==='error'?'Thời gian xử lý: ':'Đã Get trong ')+Math.floor((state.durationMs||0)/1000)+' giây';
 $('admin').hidden=state.user?.role!=='admin';$('error-details').hidden=!state.details;$('error-text').textContent=state.details||'';
 if(previous?.details!==state.details)$('error-details').open=false;
 if(state.phase==='error'&&previous?.error!==state.error)notice(state.errorText,'error');
 if(!ready)clearManual();
 tick();
 if(ready&&autoCopy&&lastReady!==state.requestId){autoCopy=false;lastReady=state.requestId;void copy(true);}
}
async function update(action='state'){try{render(await send(action));}catch(e){error(e);try{render(await send('state'));}catch{}}}
async function copy(auto=false){
 if(busy)return;busy=true;$('copy').disabled=true;
 try{
  const result=await send('copy',{auto:auto===true,requestId:state?.requestId});
  if(!state?.user||result.expiresAt<=now())throw new Error('MASTER_EXPIRED');
  try{await navigator.clipboard.writeText(result.password);notice('Đã copy master.','success');clearManual();}
  catch{manualExpiry=result.expiresAt;$('manual').value=result.password;$('manual-panel').hidden=false;$('manual').focus();$('manual').select();notice('Chrome chưa copy được. Chọn mã bên trên rồi nhấn Ctrl+C.','error');}
 }catch(e){clearManual();error(e);await update();}finally{busy=false;$('copy').disabled=false;}
}
$('settings').addEventListener('click',()=>chrome.runtime.openOptionsPage());$('open-settings').addEventListener('click',()=>chrome.runtime.openOptionsPage());
$('password-toggle').addEventListener('click',()=>{const visible=$('password').type==='password';$('password').type=visible?'text':'password';$('password-toggle').textContent=visible?'Ẩn':'Hiện';$('password-toggle').setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');$('password-toggle').setAttribute('aria-pressed',String(visible));});
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;$('login-submit').disabled=true;notice('Đang đăng nhập…');
 try{render(await send('login',{username:$('username').value,password:$('password').value}));notice('Đăng nhập thành công.','success');}
 catch(e){error(e);}finally{$('password').value='';hidePassword();busy=false;$('login-submit').disabled=false;if(state)render(state);}
});
$('get').addEventListener('click',async()=>{
 if(busy)return;autoCopy=true;notice('');$('error-details').open=false;
 try{render(await send('get'));}catch(e){autoCopy=false;error(e);await update();}
});
$('copy').addEventListener('click',()=>copy(false));
$('logout').addEventListener('click',async()=>{
 autoCopy=false;clearManual();$('logout').disabled=true;
 try{const result=await send('logout');render(result);notice(result.logoutRevoked?'Đã đăng xuất.':'Đã xóa phiên trên extension. Chưa kết nối được server để thu hồi phiên; phiên cũ sẽ hết hạn theo cấu hình.');}
 catch(e){error(e);}finally{$('logout').disabled=false;}
});
$('admin').addEventListener('click',()=>{if(state?.base&&state.user?.role==='admin')chrome.tabs.create({url:state.base});});
chrome.storage.onChanged.addListener((_changes,area)=>{if(area==='session')void update();});
window.addEventListener('pagehide',()=>{clearManual();clearInterval(timer);clearTimeout(noticeTimer);});
await update();await update('refresh');timer=setInterval(tick,250);
