import {normalizeBase,messages} from './core.js';
const $=id=>document.getElementById(id);
function notice(text,error=false){$('notice').textContent=text;$('notice').className='notice '+(error?'error':'success');}
$('extension-id').textContent=chrome.runtime.id;
$('copy-id').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(chrome.runtime.id);notice('Đã copy ID extension.');}catch{notice('Chọn ID bên trên để copy thủ công.',true);}});
$('close').addEventListener('click',()=>window.close());
$('config-form').addEventListener('submit',async e=>{
 e.preventDefault();const button=$('save');button.disabled=true;
 try{
  const base=normalizeBase($('base').value);
  const granted=await chrome.permissions.request({origins:[base+'/*']});if(!granted)throw new Error('PERMISSION_REQUIRED');
  const result=await chrome.runtime.sendMessage({action:'configure',base});if(!result?.ok)throw new Error(result?.error||'FAILED');
  $('base').value=base;notice('Đã lưu kết nối. Nếu chưa cấu hình, thêm ID extension vào Vercel rồi redeploy; sau đó mở icon để đăng nhập.');
 }catch(e){notice(messages[e.message]||messages.FAILED,true);}finally{button.disabled=false;}
});
const result=await chrome.runtime.sendMessage({action:'state'});if(result?.ok)$('base').value=result.data.base||'';
