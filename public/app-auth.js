(() => {
 const $=id=>document.getElementById(id);
 const version=$('app-version').textContent.trim().replace(/^v/,'');
 let authEpoch=0,offset=0,total=0,selectedTab='master',resetId='',historyLoad=0,usersLoad=0,deleteId='';
 let sessionClockTimer,sessionLifetime=0,sessionStarted=0,sessionWallStarted=0,sessionElapsed=0;
 let sessionExpiredLocally=false;
 let userRows=[];
 const rememberedLoginKey='master-password.remembered-login.v1';
 function forgetLogin(){try{localStorage.removeItem(rememberedLoginKey);}catch{} }
 function restoreLogin(){
  try{
   const raw=localStorage.getItem(rememberedLoginKey);if(!raw)return;
   const saved=JSON.parse(raw);
   if(saved?.version!==1||typeof saved.username!=='string'||!saved.username||saved.username.length>64||typeof saved.password!=='string'||!saved.password||saved.password.length>256){forgetLogin();return;}
   $('login-username').value=saved.username;$('login-password').value=saved.password;$('login-remember').checked=true;
  }catch{forgetLogin();}
 }
 function rememberLogin(username,password,enabled){
  if(!enabled){forgetLogin();return;}
  try{localStorage.setItem(rememberedLoginKey,JSON.stringify({version:1,username,password}));}
  catch{window.MasterNotify?.error?.('Đăng nhập thành công nhưng trình duyệt không cho phép lưu thông tin.');}
 }
 $('login-remember').addEventListener('change',()=>{if(!$('login-remember').checked)forgetLogin();});
 const searchText=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[đĐ]/g,'d').toLocaleLowerCase('vi-VN').replace(/\s+/g,' ').trim();
 function hideLoginPassword(){
  $('login-password').type='password';$('login-password-toggle').textContent='Hiện';
  $('login-password-toggle').setAttribute('aria-pressed','false');$('login-password-toggle').setAttribute('aria-label','Hiện mật khẩu');
 }
 $('login-password-toggle').addEventListener('click',()=>{
  const visible=$('login-password').type==='password';$('login-password').type=visible?'text':'password';
  $('login-password-toggle').textContent=visible?'Ẩn':'Hiện';$('login-password-toggle').setAttribute('aria-pressed',String(visible));
  $('login-password-toggle').setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');
 });
 const errors={UNAUTHENTICATED:'Vui lòng đăng nhập lại.',INVALID_CREDENTIALS:'Sai username, mật khẩu hoặc tài khoản đã bị khóa.',
  FORBIDDEN:'Tài khoản không có quyền thực hiện thao tác.',AUTH_NOT_CONFIGURED:'Chưa cấu hình đăng nhập. Liên hệ quản trị viên.',
  DATABASE_NOT_CONFIGURED:'Chưa cấu hình dữ liệu. Liên hệ quản trị viên.',DATABASE_NOT_READY:'Chưa khởi tạo dữ liệu. Liên hệ quản trị viên.',
  DATABASE_UNAVAILABLE:'Chưa kết nối được cơ sở dữ liệu. Vui lòng thử lại sau.',VERSION_MISMATCH:'Giao diện và server khác phiên bản. Tải lại trang.',
  RATE_LIMITED:'Quá nhiều thao tác. Vui lòng thử lại sau.',
  USERNAME_EXISTS:'Username đã tồn tại.',RESERVED_USERNAME:'Username này dành cho admin.',PASSWORD_POLICY:'Mật khẩu phải có từ 4 đến 256 ký tự.',
  INVALID_INPUT:'Thông tin chưa hợp lệ. Kiểm tra các trường và khoảng ngày.',USER_NOT_FOUND:'Tài khoản không tồn tại.',
  CURRENT_PASSWORD_INVALID:'Mật khẩu hiện tại chưa đúng.',PASSWORD_CONFIRM_MISMATCH:'Hai lần nhập mật khẩu mới chưa khớp.',
  SESSION_HOURS_INVALID:'Thời hạn phiên phải là số giờ nguyên từ 1 đến 168.',
  HISTORY_NOT_DELETABLE:'Dòng lịch sử đang xử lý hoặc đã được xóa. Tải lại lịch sử.'};
 const show=(id,text,type='')=>{if(type==='success'){window.MasterNotify?.success(text);text='';}$(id).textContent=text;$(id).className='note '+type;};
 const configMessages={
  ADMIN_USERNAME_MISSING:'ADMIN_USERNAME: deployment chưa nhận được giá trị.',
  ADMIN_USERNAME_INVALID:'ADMIN_USERNAME: cần 3–64 ký tự, bắt đầu bằng chữ/số; chỉ dùng chữ không dấu, số, dấu . _ -.',
  ADMIN_PASSWORD_MISSING:'ADMIN_PASSWORD: deployment chưa nhận được giá trị.',
  ADMIN_PASSWORD_TOO_SHORT:'ADMIN_PASSWORD: cần ít nhất 8 ký tự.',
  ADMIN_PASSWORD_TOO_LONG:'ADMIN_PASSWORD: tối đa 256 ký tự.',
  SESSION_SECRET_MISSING:'SESSION_SECRET: deployment chưa nhận được giá trị.',
  SESSION_SECRET_TOO_SHORT:'SESSION_SECRET: cần ít nhất 32 ký tự.'
 };
 function errorText(e){
  if(e.message==='AUTH_NOT_CONFIGURED'){
   const issues=e.diagnostic?.configIssues;
   const details=Array.isArray(issues)?[...new Set(issues.filter(s=>typeof s==='string'&&Object.hasOwn(configMessages,s)))].map(s=>configMessages[s]):[];
   if(details.length)return 'Cấu hình đăng nhập chưa hợp lệ. '+details.join(' ')+' Kiểm tra Environment Variables của đúng project và môi trường, sau đó deploy lại.';
  }
  return errors[e.message]||'Không hoàn tất được yêu cầu. Vui lòng thử lại.';
 }
 function requireLogin({expired=false}={}){
  hideLoginPassword();$('login-password').value='';userRows=[];$('users-search').value='';$('users-search-count').textContent='';
  restoreLogin();
  sessionExpiredLocally=expired;
  clearInterval(sessionClockTimer);sessionClockTimer=undefined;sessionLifetime=0;sessionElapsed=0;
  authEpoch++;historyLoad++;usersLoad++;window.MasterSession=null;window.clearMaster?.();$('workspace').hidden=true;$('login-panel').hidden=false;
  $('tab-users').hidden=true;$('actor-filter').hidden=true;document.querySelector('main').classList.remove('wide');
  $('tab-history').hidden=true;$('tab-password').hidden=true;$('password-form').reset();$('password-status').textContent='';
  $('history-delete-dialog').close();deleteId='';window.MasterNotify?.clear();
  $('create-form').reset();$('history-actor').replaceChildren();$('who').textContent='';
  $('session-settings-form').reset();$('session-settings-status').textContent='';
  $('users-rows').replaceChildren();$('history-rows').replaceChildren();$('reset-dialog').close();$('reset-password').value='';resetId='';
 }
 window.MasterAccess={requireLogin,errorText,checkSession:()=>{checkSessionClock();return !!window.MasterSession;}};
 function remainingSession(){
  sessionElapsed=Math.max(sessionElapsed,0,performance.now()-sessionStarted,Date.now()-sessionWallStarted);
  return sessionLifetime-sessionElapsed;
 }
 function checkSessionClock(){
  if(!window.MasterSession||!sessionClockTimer||remainingSession()>0)return;
  requireLogin({expired:true});show('login-status','Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
 }
 function armSessionClock(remainingMs,sameSession){
  if(!Number.isFinite(remainingMs)||remainingMs<=0){requireLogin({expired:true});show('login-status','Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');return false;}
  const ms=sameSession&&sessionClockTimer?Math.min(remainingSession(),remainingMs):remainingMs;
  clearInterval(sessionClockTimer);sessionLifetime=ms;sessionElapsed=0;sessionStarted=performance.now();sessionWallStarted=Date.now();
  sessionClockTimer=setInterval(checkSessionClock,1000);checkSessionClock();return !!window.MasterSession;
 }
 async function api(path,body){
  const options={method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)};
  if(body){options.headers={'Content-Type':'application/json','X-Master-Request':'1','X-App-Version':version,'X-CSRF-Token':window.MasterSession?.csrfToken||''};options.body=JSON.stringify(body);}
  const requestSession=window.MasterSession;
  const started=performance.now();
  const r=await fetch(path,options);const d=await r.json();
  if(d.version!==version)throw new Error('VERSION_MISMATCH');
  if(!r.ok){if(r.status===401&&body?.action!=='login'&&window.MasterSession===requestSession)requireLogin();throw Object.assign(new Error(d.error||'FAILED'),{diagnostic:d});}
  // Bound transport time conservatively; the backend's DB expiry is authoritative.
  if(path==='/api/auth'&&Number.isFinite(d.sessionRemainingMs))d.sessionRemainingMs=Math.max(0,d.sessionRemainingMs-(performance.now()-started));
  return d;
 }
 function enter(d){
  sessionExpiredLocally=false;
  const sameSession=window.MasterSession?.csrfToken===d.csrfToken;
  if(window.MasterSession?.csrfToken!==d.csrfToken){authEpoch++;window.clearMaster?.();}
  if(window.MasterSession?.csrfToken!==d.csrfToken)window.MasterSession={user:d.user,csrfToken:d.csrfToken};
  if(!armSessionClock(d.sessionRemainingMs,sameSession))return;
  $('login-panel').hidden=true;$('workspace').hidden=false;$('login-password').value='';
  hideLoginPassword();
  $('who').textContent=`${d.user.fullName} · ${d.user.username}${d.user.role==='admin'?' · Admin':''}`;
  $('tab-users').hidden=d.user.role!=='admin';$('actor-filter').hidden=d.user.role!=='admin';
  $('tab-history').hidden=d.user.role!=='admin';$('tab-password').hidden=d.user.role!=='user';
 }
 async function refresh(){
  if(sessionExpiredLocally)return;
  const epoch=authEpoch;try{const d=await api('/api/auth');if(epoch!==authEpoch)return;enter(d);}
  catch(e){if(epoch!==authEpoch)return;if(e.message==='UNAUTHENTICATED')requireLogin();else show(window.MasterSession?'app-status':'login-status',errorText(e),'error');}
 }
 async function busy(button,work,statusId='app-status'){
  button.disabled=true;try{await work();}catch(e){show(statusId,errorText(e),'error');}finally{button.disabled=false;}
 }
 function row(cells){const tr=document.createElement('tr');for(const text of cells){const td=document.createElement('td');td.textContent=text??'—';tr.append(td);}return tr;}
 const time=s=>s?new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false}):'—';
 function empty(tbody,text,span){const tr=row([text]);tr.firstChild.colSpan=span;tr.firstChild.className='empty';tbody.append(tr);}
 function filterUsers(){
  if(window.MasterSession?.user.role!=='admin')return;
  const query=searchText($('users-search').value);let visible=0;
  for(const r of userRows){r.element.hidden=!!query&&!r.search.includes(query);if(!r.element.hidden)visible++;}
  const emptyRow=$('users-search-empty');
  if(emptyRow){emptyRow.hidden=visible>0;emptyRow.firstChild.textContent=userRows.length?'Không tìm thấy tài khoản phù hợp.':'Chưa có tài khoản. Tạo tài khoản đầu tiên ở bên trên.';}
  $('users-search-count').textContent=`Hiển thị ${visible}/${userRows.length} tài khoản`;
 }
 $('users-search').addEventListener('input',filterUsers);
 async function loadUsers(){
  const sequence=++usersLoad,session=window.MasterSession;const d=await api('/api/admin');
  if(sequence!==usersLoad||window.MasterSession!==session)return;
  $('user-session-hours').value=String(d.settings.userSessionHours);
  $('users-rows').replaceChildren();const filter=$('history-actor'),previous=filter.value;
  userRows=[];
  filter.replaceChildren();for(const [value,label] of [['','Tất cả'],['admin','Quản trị viên'],...d.users.map(u=>[u.id,`${u.full_name} (${u.username})`])]){
   const opt=document.createElement('option');opt.value=value;opt.textContent=label;filter.append(opt);
  }filter.value=previous;
  for(const u of d.users){
   const tr=row([u.full_name,u.username,u.active?'Hoạt động':'Đã khóa',u.get_count]);
   const td=document.createElement('td');td.className='row-actions';
   const toggle=document.createElement('button');toggle.type='button';toggle.className='secondary';toggle.textContent=u.active?'Khóa':'Mở khóa';
   toggle.addEventListener('click',()=>busy(toggle,async()=>{await api('/api/admin',{action:'toggle',id:u.id,active:!u.active});show('app-status','Đã cập nhật trạng thái tài khoản.','success');await loadUsers();}));
   const reset=document.createElement('button');reset.type='button';reset.className='secondary';reset.textContent='Đặt lại mật khẩu';
   reset.addEventListener('click',()=>{resetId=u.id;$('reset-target').textContent=`${u.full_name} · ${u.username}`;$('reset-password').value='';show('reset-status','');$('reset-dialog').showModal();});
   td.append(toggle,reset);tr.append(td);$('users-rows').append(tr);
   userRows.push({element:tr,search:searchText(`${u.full_name} ${u.username}`)});
  }
  const emptyRow=row(['']);emptyRow.id='users-search-empty';emptyRow.firstChild.colSpan=5;emptyRow.firstChild.className='empty';$('users-rows').append(emptyRow);filterUsers();
 }
 async function loadHistory(){
  const sequence=++historyLoad,session=window.MasterSession;
  const p=new URLSearchParams({offset:String(offset)});
  if($('history-from').value)p.set('from',$('history-from').value);
  if($('history-to').value)p.set('to',$('history-to').value);
  if(window.MasterSession?.user.role==='admin'&&$('history-actor').value)p.set('actor',$('history-actor').value);
  const d=await api('/api/history?'+p);
  if(sequence!==historyLoad||window.MasterSession!==session)return;
  total=d.stats.total;for(const k of ['total','issued','failed'])$('stat-'+k).textContent=String(d.stats[k]);
  $('history-rows').replaceChildren();const labels={issued:'Đã trả mã',failed:'Lỗi',denied:'Từ chối',pending:'Đang xử lý',interrupted:'Gián đoạn / chưa trả mã'};
  for(const r of d.items){
   const tr=row([`${r.full_name} (${r.username})`,r.password_kind==='edu'?'EDU':'Master',time(r.requested_at),`${labels[r.status]||r.status}${r.error_code?' · '+r.error_code:''}`,time(r.expires_at),r.id]);
   const td=document.createElement('td'),button=document.createElement('button');button.type='button';button.className='danger';button.textContent='Xóa';button.disabled=r.status==='pending';
   button.addEventListener('click',()=>openDelete(r.id,`Xóa yêu cầu của ${r.full_name} (${r.username}) lúc ${time(r.requested_at)}?`));td.append(button);tr.append(td);$('history-rows').append(tr);
  }
  if(!d.items.length)empty($('history-rows'),'Không có yêu cầu trong khoảng đã chọn.',7);
  $('history-prev').disabled=offset===0;$('history-next').disabled=offset+50>=total;
  $('history-page').textContent=total?`${offset+1}–${Math.min(offset+50,total)} / ${total}`:'0 yêu cầu';
 }
 async function tab(name){
  const role=window.MasterSession?.user.role;
  if(!role||['history','users'].includes(name)&&role!=='admin'||name==='password'&&role!=='user')return;
  selectedTab=name;show('app-status','');
  for(const t of ['master','history','users','password']){$(t+'-panel').hidden=t!==name;$('tab-'+t).setAttribute('aria-pressed',String(t===name));}
  document.querySelector('main').classList.toggle('wide',true);
  try{if(name==='users')await loadUsers();if(name==='history'){offset=0;if(window.MasterSession?.user.role==='admin')await loadUsers();await loadHistory();}}
  catch(e){show('app-status',errorText(e),'error');}
 }
 for(const name of ['master','history','users','password'])$('tab-'+name).addEventListener('click',()=>tab(name));
 $('login-form').addEventListener('submit',e=>{e.preventDefault();busy($('login-submit'),async()=>{
  const username=$('login-username').value,password=$('login-password').value,remember=$('login-remember').checked;
  try{const d=await api('/api/auth',{action:'login',username,password});enter(d);if(window.MasterSession)rememberLogin(username,password,remember&&$('login-remember').checked);show('login-status','Đăng nhập bằng tài khoản được admin cấp.');await tab('master');}
  finally{$('login-password').value='';hideLoginPassword();}
 },'login-status');});
 $('logout').addEventListener('click',()=>busy($('logout'),async()=>{await api('/api/auth',{action:'logout'});requireLogin();show('login-status','Đã đăng xuất.');}));
 $('session-settings-form').addEventListener('submit',e=>{e.preventDefault();busy($('session-settings-save'),async()=>{
  if(window.MasterSession?.user.role!=='admin')return;
  const raw=$('user-session-hours').value;
  if(!/^\d{1,3}$/.test(raw)||Number(raw)<1||Number(raw)>168)throw new Error('SESSION_HOURS_INVALID');
  const session=window.MasterSession;
  const d=await api('/api/admin',{action:'set_session_hours',hours:Number(raw)});if(window.MasterSession!==session)return;
  $('user-session-hours').value=String(d.settings.userSessionHours);
  show('session-settings-status',`Đã lưu thời hạn phiên đăng nhập: ${d.settings.userSessionHours} giờ. Áp dụng từ lần đăng nhập tiếp theo.`,'success');
 },'session-settings-status');});
 $('create-form').addEventListener('submit',e=>{e.preventDefault();busy($('create-submit'),async()=>{
  try{await api('/api/admin',{action:'create',fullName:$('create-name').value,username:$('create-username').value,password:$('create-password').value});
   $('create-form').reset();show('app-status','Đã tạo tài khoản. Gửi thông tin đăng nhập riêng cho người dùng.','success');await loadUsers();}
  finally{$('create-password').value='';}
 });});
 $('reset-form').addEventListener('submit',e=>{e.preventDefault();busy($('reset-submit'),async()=>{
  try{await api('/api/admin',{action:'reset',id:resetId,password:$('reset-password').value});$('reset-dialog').close();show('app-status','Đã đặt lại mật khẩu và thu hồi các phiên cũ.','success');}
  finally{$('reset-password').value='';}
 },'reset-status');});
 $('reset-cancel').addEventListener('click',()=>{$('reset-password').value='';$('reset-dialog').close();});
 $('reset-dialog').addEventListener('close',()=>{$('reset-password').value='';resetId='';});
 $('history-form').addEventListener('submit',e=>{e.preventDefault();offset=0;busy($('history-submit'),loadHistory);});
 $('history-prev').addEventListener('click',()=>{offset=Math.max(0,offset-50);loadHistory().catch(e=>show('app-status',errorText(e),'error'));});
 $('history-next').addEventListener('click',()=>{offset+=50;loadHistory().catch(e=>show('app-status',errorText(e),'error'));});
 $('password-form').addEventListener('submit',e=>{e.preventDefault();busy($('password-submit'),async()=>{
  try{
   if($('password-new').value!==$('password-confirm').value)throw new Error('PASSWORD_CONFIRM_MISMATCH');
   const session=window.MasterSession;
   await api('/api/auth',{action:'change_password',currentPassword:$('password-current').value,newPassword:$('password-new').value});
   if(window.MasterSession!==session)return;
   forgetLogin();$('login-remember').checked=false;requireLogin();show('login-status','Vui lòng đăng nhập bằng mật khẩu mới.');window.MasterNotify?.success('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
  }finally{$('password-form').reset();}
 },'password-status');});
 function openDelete(id,text){
  if(window.MasterSession?.user.role!=='admin')return;
  deleteId=id;$('history-delete-description').textContent=text;show('history-delete-status','');$('history-delete-dialog').showModal();
 }
 $('history-delete-all').addEventListener('click',()=>openDelete('all','Xóa tất cả lịch sử Get của mọi người dùng, bao gồm dữ liệu ngoài bộ lọc đang chọn? Yêu cầu đang xử lý sẽ được giữ lại.'));
 $('history-delete-cancel').addEventListener('click',()=>{$('history-delete-dialog').close();deleteId='';});
 $('history-delete-form').addEventListener('submit',e=>{e.preventDefault();busy($('history-delete-confirm'),async()=>{
  const session=window.MasterSession,id=deleteId;if(!id||session?.user.role!=='admin')return;
  const body=id==='all'?{action:'delete_all',confirm:'DELETE_ALL_GET_HISTORY'}:{action:'delete_one',id};
  const d=await api('/api/history',body);if(window.MasterSession!==session)return;
  $('history-delete-dialog').close();deleteId='';offset=0;window.MasterNotify?.success(`Đã xóa ${d.deleted} dòng lịch sử.`);await loadHistory();
 },'history-delete-status');});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkSessionClock();refresh();}});
 window.addEventListener('pageshow',()=>{checkSessionClock();refresh();});
 setInterval(()=>{if(window.MasterSession&&!document.hidden)refresh();},30000);
 requireLogin();refresh();
})();
