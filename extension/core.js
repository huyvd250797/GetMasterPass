export const VERSION='2.6.5';
export const messages={
 INVALID_CREDENTIALS:'Sai tài khoản, mật khẩu hoặc tài khoản đã bị khóa.',UNAUTHENTICATED:'Phiên đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.',
 EXTENSION_NOT_ALLOWED:'Extension chưa được cho phép. Thêm ID trong Cài đặt vào CHROME_EXTENSION_IDS trên Vercel rồi redeploy.',
 VERSION_MISMATCH:'Extension và backend khác phiên bản. Cập nhật cả hai lên v2.6.5 rồi tải lại extension.',
 TRY_AGAIN:'Yêu cầu khác đang lấy master. Vui lòng đợi vài giây rồi thử lại.',
 RATE_LIMITED:'Bạn thao tác quá nhanh. Vui lòng chờ rồi thử lại.',NOT_CONFIGURED:'Server chưa cấu hình đầy đủ thông tin HRM.',
 AUTH_NOT_CONFIGURED:'Server chưa cấu hình đăng nhập.',DATABASE_NOT_READY:'Cơ sở dữ liệu chưa được khởi tạo.',DATABASE_UNAVAILABLE:'Không kết nối được cơ sở dữ liệu.',
 AUDIT_UNAVAILABLE:'Chưa ghi được lịch sử. Vui lòng thử lại.',LOGIN_FAILED:'Không đăng nhập được HRM.',AUTH_BLOCKED:'HRM yêu cầu xác minh. Liên hệ quản trị viên.',
 HRM_UI_CHANGED:'Giao diện HRM thay đổi. Liên hệ quản trị viên.',HRM_TIMEOUT:'HRM xử lý quá lâu. Vui lòng thử lại.',HRM_CONNECTION_FAILED:'Không kết nối được HRM.',
 HRM_ACCESS_DENIED:'HRM từ chối truy cập.',COPY_FAILED:'HRM chưa trả được mật khẩu.',CLIPBOARD_UNAVAILABLE:'Không đọc được clipboard trên server.',
 NETWORK:'Không kết nối được app. Kiểm tra URL Vercel và mạng.',TIMEOUT:'Yêu cầu quá thời gian. Vui lòng thử lại.',INTERRUPTED:'Yêu cầu bị gián đoạn khi Chrome dừng phần nền. Bấm Thử lại.',
 CONFIG_REQUIRED:'Mở Cài đặt để khai báo URL app Master Password.',PERMISSION_REQUIRED:'Chưa được cấp quyền kết nối URL này. Mở Cài đặt và lưu lại.',
 INVALID_URL:'Nhập URL HTTPS của app trên Vercel, ví dụ https://ten-app.vercel.app, không phải URL HRM.',
 INVALID_RESPONSE:'Server trả kết quả chưa hợp lệ. Kiểm tra URL và deployment.',MASTER_EXPIRED:'Master đã hết hạn. Bấm Get & Copy để lấy lại.',
 FORBIDDEN:'Tài khoản không có quyền thao tác.',BUSY:'Đang xử lý yêu cầu. Vui lòng chờ.',FAILED:'Chưa hoàn tất thao tác. Vui lòng thử lại.'
};
export function normalizeBase(raw){
 try{const u=new URL(String(raw).trim());if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw 0;return u.origin;}
 catch{throw new Error('INVALID_URL');}
}
export function createCompanion({chrome:api,fetch:fetcher=fetch,wall=()=>Date.now(),mono=()=>performance.now(),schedule=setInterval,cancel=clearInterval,onState=async()=>{}}={}){
 let auth=null,config=null,state={phase:'idle'},epoch=0,pending=null,bootPromise,logging=false,authWrites=Promise.resolve(),autoCopyGrant=null;
 const bornWall=wall(),bornMono=mono();let seen=bornWall;
 const now=()=>seen=Math.max(seen,wall(),bornWall+mono()-bornMono);
 const knownError=e=>Object.hasOwn(messages,e?.message)?e.message:'FAILED';
 const diagnostic=d=>['error','stage','reason','requestId'].map(k=>[k,d?.[k]]).filter(([,v])=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v)).map(([k,v])=>k+': '+v).join('\n');
 async function badge(){
  const valid=auth&&auth.expiresAt>now()&&state.master?.expiresAt>now();
  const text=state.phase==='pending'?'…':state.phase==='ready'&&valid?'OK':state.phase==='error'?'!':'';
  await api.action.setBadgeText({text});await api.action.setBadgeBackgroundColor({color:state.phase==='ready'?'#18a778':'#da8b30'});
 }
 async function save(){await api.storage.session.set({companionState:state});await badge();await onState(publicState());}
 // Serialize durable credential writes so a delayed refresh cannot restore a
 // token after logout, expiry or a newer login. Store session token only.
 async function persistAuth(){
  const value=auth?structuredClone(auth):null,revision=epoch;
  authWrites=authWrites.catch(()=>{}).then(async()=>{
   if(revision!==epoch)return;
   if(!value){await api.storage.local.remove('companionAuth');await api.storage.session.remove('companionAuth');return;}
   await api.storage.session.set({companionAuth:value});
   if(revision===epoch)await api.storage.local.set({companionAuth:value});
  });
  return authWrites;
 }
 async function discardAuth(){autoCopyGrant=null;auth=null;state={phase:'idle'};await persistAuth();await save();}
 async function init(){
  if(!bootPromise)bootPromise=(async()=>{
   await api.storage.local.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'});
   await api.storage.session.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'});
   const [local,session]=await Promise.all([api.storage.local.get(['companionConfig','companionAuth']),api.storage.session.get(['companionAuth','companionState'])]);
   config=local.companionConfig||null;
   auth=session.companionAuth||local.companionAuth||null;state=session.companionState||{phase:'idle'};
   if(auth&&(!Number.isFinite(auth.expiresAt)||auth.expiresAt<=now()||auth.base!==config?.base))await discardAuth();
   else if(state.phase==='pending'){state={phase:'error',error:'INTERRUPTED',durationMs:Math.max(0,now()-state.startedAt)};await save();}
   await expire();
   if(auth){delete auth.remember;await persistAuth();}
   await badge();await onState(publicState());
  })();return bootPromise;
 }
 async function expire(){
  if(auth&&auth.expiresAt<=now()){epoch++;pending?.controller.abort();await discardAuth();state={phase:'error',error:'UNAUTHENTICATED'};await save();}
  if(state.master&&state.master.expiresAt<=now()){delete state.master;state.phase='idle';await save();}
 }
 function publicState(){
  return {configured:!!config?.base,base:config?.base||'',user:auth?.user||null,sessionExpiresAt:auth?.expiresAt||null,
   phase:state.phase,startedAt:state.startedAt,durationMs:state.durationMs,step:state.step||0,
   masterExpiresAt:state.master?.expiresAt||null,requestId:state.master?.requestId||'',
   error:state.error||'',errorText:messages[state.error]||'',details:state.details||'',version:VERSION};
 }
 async function snapshot(){await init();await expire();return publicState();}
 async function transport(action,body={},credentials=auth,{controller,progress}={}){
  const base=credentials?.base||config?.base;if(!base)throw new Error('CONFIG_REQUIRED');
  if(!await api.permissions.contains({origins:[base+'/*']}))throw new Error('PERMISSION_REQUIRED');
  const c=controller||new AbortController(),started=now();
  const timeout=setTimeout(()=>c.abort(),action==='get'?65000:20000);
  let response;
  try{
   response=await fetcher(base+'/api/extension',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:c.signal,
    headers:{'Content-Type':'application/json','X-App-Version':VERSION,'X-Extension-Id':api.runtime.id,...(credentials?.token?{Authorization:'Bearer '+credentials.token}:{})},
    body:JSON.stringify({action,...body})});
   let data,status=response.status;
   if(action==='get'&&response.ok&&response.headers.get('content-type')?.includes('application/x-ndjson')){
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',bytes=0,result=false;
    for(;;){
     const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>65536)throw new Error('INVALID_RESPONSE');buffer+=decoder.decode(part.value,{stream:true});
     let at;while((at=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!line.trim())continue;let item;try{item=JSON.parse(line);}catch{throw new Error('INVALID_RESPONSE');}
      if(item.type==='progress'){if(item.version!==VERSION)throw new Error('VERSION_MISMATCH');await progress?.(item.step);}
      else if(item.type==='result'){if(result)throw new Error('INVALID_RESPONSE');data=item.data;status=item.status;result=true;}
     }
    }
    if(!result||buffer.trim())throw new Error('INTERRUPTED');
   }else{try{data=await response.json();}catch{throw new Error('INVALID_RESPONSE');}}
   if(data?.version!==VERSION)throw new Error('VERSION_MISMATCH');
   if(status<200||status>=300)throw Object.assign(new Error(Object.hasOwn(messages,data.error)?data.error:'FAILED'),{diagnostic:diagnostic(data),httpStatus:status});
   if(Number.isFinite(data.sessionRemainingMs))data.sessionRemainingMs=Math.max(0,data.sessionRemainingMs-(now()-started));
   return data;
  }catch(e){if(c.signal.aborted)throw new Error('TIMEOUT');if(Object.hasOwn(messages,e.message))throw e;throw new Error('NETWORK');}
  finally{clearTimeout(timeout);}
 }
 async function refresh(){
  await init();await expire();if(!auth)return publicState();const current=auth,revision=epoch;
  try{
   const data=await transport('session',{},current);
   if(epoch!==revision||auth!==current)return publicState();
   if(!Number.isFinite(data.sessionRemainingMs)||data.sessionRemainingMs<=0)throw new Error('UNAUTHENTICATED');
   auth.expiresAt=Math.min(auth.expiresAt,now()+data.sessionRemainingMs);
   auth.user=data.user;
   await persistAuth();
   await expire();await badge();await onState(publicState());return publicState();
  }catch(e){
   if(epoch===revision&&auth===current&&e.message==='UNAUTHENTICATED'){epoch++;pending?.controller.abort();await discardAuth();}
   throw e;
  }
 }
 async function login(username,password){
  await init();if(pending||auth||logging)throw new Error('BUSY');
  logging=true;try{
  const revision=epoch;
  const data=await transport('login',{username,password},null);
  if(revision!==epoch)throw new Error('INTERRUPTED');
  if(typeof data.extensionToken!=='string'||!data.extensionToken.startsWith('ext1.')||!Number.isFinite(data.sessionRemainingMs)||data.sessionRemainingMs<=0||!data.user)throw new Error('INVALID_RESPONSE');
  auth={token:data.extensionToken,base:config.base,user:data.user,expiresAt:now()+data.sessionRemainingMs};
  await persistAuth();
  state={phase:'idle'};await save();return publicState();
  }finally{logging=false;}
 }
 async function logout(){
  await init();const old=auth;epoch++;pending?.controller.abort();await discardAuth();
  let revoked=true;if(old)try{await transport('logout',{},old);}catch{revoked=false;}
  return {...publicState(),logoutRevoked:revoked};
 }
 async function configure(raw){
  await init();const base=normalizeBase(raw);
  if(!await api.permissions.contains({origins:[base+'/*']}))throw new Error('PERMISSION_REQUIRED');
  if(config?.base!==base){await logout();config={base};await api.storage.local.set({companionConfig:config});}
  return publicState();
 }
 async function startGet(){
  await init();await expire();if(!auth)throw new Error('UNAUTHENTICATED');
  if(pending)return publicState();if(state.master?.expiresAt>now())return publicState();
  const revision=epoch,current=auth,controller=new AbortController();
  autoCopyGrant=null;state={phase:'pending',startedAt:now(),step:0};
  const task={controller,done:null};pending=task;
  await save();
  // Progress lives in storage.session; closing the popup does not cancel this job.
  const heartbeat=schedule(()=>{if(pending===task)void api.storage.session.set({companionState:state}).catch(()=>{});},10000);
  task.done=(async()=>{
   try{
    const data=await transport('get',{},current,{controller,progress:async step=>{
     if(epoch===revision&&pending===task&&Number.isInteger(step)&&step>=state.step&&step<=3){state.step=step;await save();}
    }});
    if(epoch!==revision||auth!==current)return;
    if(current.expiresAt<=now())throw new Error('UNAUTHENTICATED');
    if(typeof data.password!=='string'||!data.password.trim()||data.password.length>4096||!Number.isFinite(data.remainingMs)||data.remainingMs<1000||data.remainingMs>300000)throw new Error('INVALID_RESPONSE');
    // Conservatively remove an extra second for result transport. Never reset to 300s.
    state={phase:'ready',startedAt:state.startedAt,durationMs:Math.max(0,now()-state.startedAt),step:4,
     master:{password:data.password,expiresAt:now()+data.remainingMs-1000,requestId:data.requestId||''}};
    autoCopyGrant={requestId:state.master.requestId,auth:current,revision,until:now()+2000};
    await save();
   }catch(e){
    autoCopyGrant=null;
    if(epoch!==revision||auth!==current)return;
    const durationMs=Math.max(0,now()-(state.startedAt||now()));
    if(e.message==='UNAUTHENTICATED'){epoch++;await discardAuth();}
    state={phase:'error',error:knownError(e),details:e.diagnostic||'',durationMs};await save();
   }finally{cancel(heartbeat);if(pending===task)pending=null;}
  })();
  return publicState();
 }
 async function copy({auto=false,requestId}={}){
  await init();await expire();
  const revision=epoch,current=auth;
  // One immediate Auto Copy uses the final authorization of this exact Get.
  // The grant is memory-only, expires in 2s, and is consumed before any await.
  const grant=autoCopyGrant;autoCopyGrant=null;
  const freshlyVerified=auto&&grant&&grant.auth===current&&grant.revision===revision&&grant.until>now()&&
   !!requestId&&requestId===grant.requestId&&requestId===state.master?.requestId;
  if(!freshlyVerified)await refresh();if(revision!==epoch||auth!==current)throw new Error('UNAUTHENTICATED');await expire();if(!auth)throw new Error('UNAUTHENTICATED');
  if(!state.master||state.master.expiresAt<=now())throw new Error('MASTER_EXPIRED');
  return {password:state.master.password,expiresAt:state.master.expiresAt,requestId:state.master.requestId};
 }
 return {snapshot,refresh,login,logout,configure,startGet,copy,expire:async()=>{await init();await expire();await badge();await onState(publicState());return publicState();},
  wait:async()=>{await pending?.done;},error:knownError};
}
