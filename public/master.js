function mountPasswordCard(kind='master'){
 const element=id=>document.getElementById((kind==='edu'&&!['app-version','server-version'].includes(id)?'edu-':'')+id);
 const label=kind==='edu'?'EDU':'master';
const APP_VERSION = element('app-version').textContent.trim().replace(/^v/, '');
    const serverVersion = element('server-version');
    const button = element('get');
    const copyButton = element('copy');
    const active = element('active');
    const seconds = element('seconds');
    const progress = element('progress');
    const status = element('status');
    const manual = element('manual');
    const getProgress = element('get-progress');
    const getProgressBar = element('get-progress-bar');
    const getProgressTrack = element('get-progress-track');
    const getProgressLabel = element('get-progress-label');
    const getProgressStep = element('get-progress-step');
    const getElapsed = element('get-elapsed');
    const getDuration = element('get-duration');
    const getDurationValue = element('get-duration-value');
    const getDurationLabel = element('get-duration-label');
    const masterState = element('master-state');
    const getErrorDetails = element('get-error-details');
    const getErrorCode = element('get-error-code');
    const setGetLabel = label => {button.textContent=label;button.setAttribute('aria-label',label);};
    function clearGetError(){
      if(getErrorDetails){getErrorDetails.hidden=true;getErrorDetails.open=false;}
      if(getErrorCode)getErrorCode.textContent='';
    }
    let requestStarted = 0, requestWallStarted = 0, requestMilliseconds = 0, requestClockRunning = false, requestClockTimer;
    const formatDuration = ms => String(Math.floor(Math.max(0,ms)/1000));
    function elapsedRequest() {
      if (requestClockRunning) requestMilliseconds = Math.max(requestMilliseconds,0,performance.now()-requestStarted,Date.now()-requestWallStarted);
      return requestMilliseconds;
    }
    function renderElapsed() {
      if (getElapsed) getElapsed.textContent = `${formatDuration(elapsedRequest())} giây`;
    }
    function stopRequestClock() {
      elapsedRequest();requestClockRunning = false;clearInterval(requestClockTimer);requestClockTimer = undefined;
    }
    function startRequestClock() {
      stopRequestClock();requestStarted = performance.now();requestWallStarted = Date.now();requestMilliseconds = 0;requestClockRunning = true;
      renderElapsed();requestClockTimer = setInterval(renderElapsed,100);
    }
    let getStep = 0, getEpoch = 0, getPercent = 0, getStarted = 0, getTimer;
    const getRanges = [[3,12,5000],[15,24,5000],[30,90,20000],[95,99,6000]];
    function renderFetching() {
      if (getProgress.hidden) return;
      const range = getRanges[getStep];
      const elapsed = Math.max(0,performance.now() - getStarted);
      const estimate = getStep === 4 ? 100 : Math.min(99,Math.floor(range[0] + (range[1] - range[0]) * (1 - Math.exp(-elapsed / range[2]))));
      getPercent = Math.max(getPercent,estimate);
      getProgressBar.style.width = `${getPercent}%`;
      getProgressTrack.setAttribute('aria-valuenow', String(getPercent));
      getProgressTrack.setAttribute('aria-busy', String(getStep < 4));
      getProgressStep.textContent = `${getPercent}%`;
    }
    function fetching(step) {
      if (!Number.isInteger(step) || step < getStep || step > 4) return;
      if (step !== getStep || getTimer === undefined) getStarted = performance.now();
      getStep = step; getProgress.hidden = false;
      getProgressLabel.textContent = ['Chuẩn bị yêu cầu…','Đang xử lý yêu cầu…','Đang lấy mật khẩu…','Đang hoàn tất…','Đã nhận mật khẩu'][step];
      renderFetching();
      if (step === 4) {clearInterval(getTimer);getTimer = undefined;}
      else if (getTimer === undefined) getTimer = setInterval(renderFetching,250);
    }
    function clearFetching() {
      clearInterval(getTimer);getTimer = undefined;
      getProgress.hidden = true;getStep = 0;getPercent = 0;getStarted = 0;getProgressBar.style.width = '0%';
      getProgressTrack.setAttribute('aria-valuenow', '0');getProgressTrack.setAttribute('aria-busy', 'false');
      getProgressStep.textContent = '0%';getProgressLabel.textContent = '';
    }
    async function readResult(response, onProgress) {
      if (!response.headers?.get('content-type')?.includes('application/x-ndjson')) return {status:response.status,ok:response.ok,data:await response.json()};
      if (!response.body?.getReader) throw new Error('API_INVALID_RESPONSE');
      const reader = response.body.getReader(), decoder = new TextDecoder();let pending = '', result;
      function line(value) {
        if (!value.trim()) return;
        const item = JSON.parse(value);
        if (item.version && item.version !== APP_VERSION) throw new Error('VERSION_MISMATCH');
        if (item.type === 'progress' && !result && Number.isInteger(item.step) && item.step >= 1 && item.step <= 3) onProgress(item.step);
        else if (item.type === 'result' && !result && Number.isInteger(item.status) && item.status >= 200 && item.status <= 599 && item.data && typeof item.data === 'object') result = {status:item.status,ok:item.status >= 200 && item.status < 300,data:item.data};
        else throw new Error('API_INVALID_RESPONSE');
      }
      try {
        while (true) {
          const {done,value} = await reader.read();pending += done ? decoder.decode() : decoder.decode(value,{stream:true});
          if (pending.length > 32768) throw new Error('API_INVALID_RESPONSE');
          const lines = pending.split('\n');pending = lines.pop();for (const value of lines) line(value);
          if (done) {if (pending) line(pending);break;}
        }
        if (!result) throw new Error('API_INVALID_RESPONSE');return result;
      } finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
    }
    let secret = '', lifetime = 0, wallStart = 0, monotonicStart = 0, timer, masterEpoch = 0;
    const remaining = () => Math.max(0, lifetime - Math.max(Date.now() - wallStart, performance.now() - monotonicStart));
    const message = (text, type = '') => {status.textContent = text; status.className = type;};
    function expire({clearDuration=false}={}) {
      if(window.PasswordGetBusy===label)window.PasswordGetBusy=null;
      clearGetError();
      getEpoch++;clearFetching();
      stopRequestClock();
      masterEpoch++; clearInterval(timer); secret = ''; manual.value = ''; manual.hidden = true; active.hidden = true;
      copyButton.hidden = true; copyButton.disabled = false;
      button.hidden = false; button.disabled = false; setGetLabel('Get '+label+' password');
      message('');
      if (masterState) {masterState.textContent = 'Sẵn sàng';masterState.dataset.state = 'ready';}
      if (clearDuration && getDuration) getDuration.hidden = true;
    }
    if(kind==='master')window.clearMaster=()=>expire({clearDuration:true});else{const previous=window.clearMaster;window.clearMaster=()=>{previous?.();expire({clearDuration:true});};}
    function tick() {
      const ms = remaining();
      if (ms < 1000) {expire(); return;}
      seconds.textContent = String(Math.floor(ms / 1000));
      progress.style.width = `${Math.min(100, ms / 3000)}%`;
      if (masterState) {masterState.textContent = ms<30000?'Sắp hết hiệu lực':'Mã đang hiệu lực';masterState.dataset.state = ms<30000?'expiring':'active';}
    }
    async function copy(retrieved=false) {
      if(window.MasterAccess?.checkSession&&!window.MasterAccess.checkSession())return expire();
      if (!window.MasterSession?.user) return expire();
      if (!secret || remaining() < 1000) return expire();
      const epoch = masterEpoch, session = window.MasterSession, value = secret;
      const stale = () => epoch !== masterEpoch || session !== window.MasterSession;
      try {
        await navigator.clipboard.writeText(value);
        if (stale()) return;
        if (!secret || remaining() < 1000) return expire();
        manual.hidden = true; manual.value = ''; button.hidden = true;
        message('');window.MasterNotify?.success((retrieved?'Đã lấy và copy ':'Đã copy lại ')+label+' password.');
      } catch {
        if (stale()) return;
        if (!secret || remaining() < 1000) return expire();
        manual.value = secret; manual.hidden = false; button.hidden = true;
        message('Trình duyệt chưa cho phép copy. Bấm lại hoặc copy mã bên trên.', 'error');
        window.MasterNotify?.error('Chưa copy được. Bấm Copy lại hoặc copy mã thủ công.');
      }
    }
    copyButton.addEventListener('click', async () => {
      if (copyButton.disabled) return;
      copyButton.disabled = true;
      try {await copy();} finally {copyButton.disabled = false;}
    });
    button.addEventListener('click', async () => {
      if(window.MasterAccess?.checkSession&&!window.MasterAccess.checkSession())return;
      const session = window.MasterSession;
      if (!session?.user) {message('Vui lòng đăng nhập trước khi lấy master.', 'error'); return;}
      if (secret && remaining() >= 1000) {button.disabled = true; await copy(); button.disabled = false; return;}
      if (button.disabled) return;
      if(window.PasswordGetBusy){message('Đang lấy '+window.PasswordGetBusy+'. Vui lòng chờ yêu cầu hoàn tất.');return;}
      window.PasswordGetBusy=label;
      const requestEpoch = ++getEpoch;clearGetError();clearFetching();startRequestClock();fetching(0);
      if (getDuration) getDuration.hidden = true;
      if (masterState) {masterState.textContent = 'Đang xử lý';masterState.dataset.state = 'loading';}
      button.disabled = true; setGetLabel('Đang lấy…'); message('');
      let start = performance.now();
      try {
        // Server validates X-App-Version before HRM work; no extra preflight round-trip.
        const response = await fetch(kind==='edu'?'/api/edu-password':'/api/master-password', {
          method:'POST', headers:{Accept:'application/x-ndjson','X-Master-Request':'1','X-App-Version':APP_VERSION,'X-CSRF-Token':session.csrfToken}, credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(65000)
        });
        let result;
        try { result = await readResult(response, step => {if (window.MasterSession === session && getEpoch === requestEpoch) fetching(step);}); } catch (error) {if (error.message === 'VERSION_MISMATCH') throw error;throw new Error('API_INVALID_RESPONSE');}
        const {data} = result;
        if(data.kind&&(data.kind!==kind))throw new Error('API_INVALID_RESPONSE');
        if(kind==='edu'&&result.ok&&data.kind!=='edu')throw new Error('API_INVALID_RESPONSE');
        if(window.MasterAccess?.checkSession&&!window.MasterAccess.checkSession())return;
        if (window.MasterSession !== session || getEpoch !== requestEpoch) return;
        if (result.status === 401) {window.MasterAccess?.requireLogin(); throw new Error('UNAUTHENTICATED');}
        if (data.version !== APP_VERSION) throw new Error('VERSION_MISMATCH');
        serverVersion.textContent = ` · Server v${data.version}`;
        if (!result.ok) throw Object.assign(new Error(data.error || 'HRM_UNAVAILABLE'),{diagnostic:data});
        const processing = Number.isFinite(data.processingMs) && data.processingMs >= 0 ? data.processingMs : 0;
        const transit = Math.max(0, performance.now() - start - processing);
        const ms = data.remainingMs - transit;
        if (typeof data.password !== 'string' || !data.password.trim() || !Number.isFinite(ms) || ms < 1000 || ms > 300000) throw new Error('INVALID_RESPONSE');
        stopRequestClock();renderElapsed();
        if (getDuration) {getDurationLabel.textContent='Lần Get vừa hoàn tất';getDurationValue.textContent=`${formatDuration(elapsedRequest())} giây`;getDuration.hidden=false;}
        fetching(4);
        masterEpoch++; secret = data.password; lifetime = ms; wallStart = Date.now(); monotonicStart = performance.now();
        button.hidden = true; copyButton.hidden = false;
        active.hidden = false; tick(); clearInterval(timer); timer = setInterval(tick, 250);
        await copy(true);
      } catch (error) {
        if (window.MasterSession !== session || getEpoch !== requestEpoch) return;
        const errors = {
          UNAUTHENTICATED:'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.',
          RATE_LIMITED:'Đang có yêu cầu lấy mã hoặc bạn thao tác quá nhanh. Đợi ít nhất 10 giây.',
          DATABASE_NOT_CONFIGURED:'Chưa cấu hình cơ sở dữ liệu.',
          DATABASE_NOT_READY:'Chưa khởi tạo các bảng dữ liệu.',
          DATABASE_UNAVAILABLE:'Chưa kết nối được cơ sở dữ liệu.',
          AUDIT_UNAVAILABLE:'Không ghi được lịch sử. Mã chưa được trả về.',
          AUTH_NOT_CONFIGURED:'Chưa cấu hình tài khoản admin và khóa phiên.',
          VERSION_MISMATCH:'Giao diện và server khác phiên bản. Tải lại trang hoặc mở deployment mới nhất.',
          VERSION_UNAVAILABLE:'Chưa xác nhận được phiên bản server. Kiểm tra deployment và thử lại.',
          NOT_CONFIGURED:'Chưa cấu hình tài khoản HRM trên server.',
          UNSUPPORTED_RUNTIME:'API cần chạy trên Vercel hoặc server local đi kèm.',
          LOGIN_FAILED:'Không đăng nhập được HRM. Kiểm tra tài khoản trên Vercel.',
          AUTH_BLOCKED:'HRM đang yêu cầu xác minh hoặc chặn truy cập tự động.',
          LOGIN_REQUIRED:'HRM yêu cầu phương thức đăng nhập khác.',
          EDU_UI_CHANGED:'Chưa nhận diện được mục EDU và bộ đếm riêng trên HRM. Liên hệ quản trị viên.',
          HRM_UI_CHANGED:'Chưa lấy được mật khẩu. Vui lòng thử lại hoặc liên hệ quản trị viên.',
          COPY_FAILED:'HRM chưa cung cấp được mã để copy.',
          HRM_TIMEOUT:'HRM phản hồi quá lâu. Vui lòng thử lại sau.',
          BROWSER_START_FAILED:'Chromium không khởi chạy được trên server.',
          BROWSER_SETUP_FAILED:'Không thiết lập được trình duyệt hoặc quyền clipboard.',
          HRM_CONNECTION_FAILED:'Server không kết nối được đến HRM.',
          HRM_ACCESS_DENIED:'HRM từ chối truy cập từ server.',
          CLIPBOARD_UNAVAILABLE:'Clipboard của trình duyệt server chưa hoạt động.',
          API_INVALID_RESPONSE:'Server chưa trả kết quả hoàn chỉnh. Kiểm tra deployment và thử lại.',
          HRM_UNAVAILABLE:'Backend gặp lỗi khi lấy mã HRM.',
          BROWSER_UNAVAILABLE:'Server chưa khởi chạy được trình duyệt HRM.',
          INVALID_CONFIGURATION:'Cấu hình API HRM chưa hợp lệ.',
          FORBIDDEN:'Kết nối không được cấp quyền.',
          TRY_AGAIN:'Vui lòng đợi vài giây rồi thử lại.',
          GET_TIMEOUT:'Yêu cầu đã chờ quá lâu. Vui lòng thử lại.',
          REQUEST_FAILED:'Không lấy được mật khẩu. Vui lòng thử lại.',
          INVALID_RESPONSE:'HRM chưa trả về mã và thời gian hiệu lực hợp lệ.'
        };
        const d=error.diagnostic;
        const code=Object.hasOwn(errors,error.message)?error.message:['TimeoutError','AbortError'].includes(error.name)?'GET_TIMEOUT':'REQUEST_FAILED';
        // Display only diagnostic labels, never arbitrary server text.
        const details=d && /^[a-z_]{1,40}$/.test(d.stage) && /^[A-Z0-9_]{1,40}$/.test(d.reason) &&
          /^[a-f0-9-]{36}$/.test(d.requestId) ? `\nBước: ${d.stage}\nLý do: ${d.reason}\nMã yêu cầu: ${d.requestId}` : '';
        const config=code==='AUTH_NOT_CONFIGURED'&&window.MasterAccess?.errorText?'\n'+window.MasterAccess.errorText(error):'';
        if(getErrorCode)getErrorCode.textContent=`Mã lỗi: ${code}${details}${config}`;
        if(getErrorDetails){getErrorDetails.open=false;getErrorDetails.hidden=false;}
        message(errors[code], 'error');
        stopRequestClock();renderElapsed();
        if (getDuration) {getDurationLabel.textContent='Thời gian yêu cầu chưa thành công';getDurationValue.textContent=`${formatDuration(elapsedRequest())} giây`;getDuration.hidden=false;}
        if (masterState) {masterState.textContent = 'Cần thử lại';masterState.dataset.state = 'error';}
        setGetLabel('Thử lại');
      } finally {if(window.PasswordGetBusy===label)window.PasswordGetBusy=null;if (getEpoch === requestEpoch) {stopRequestClock();clearFetching();button.disabled = false;}}
    });
    document.addEventListener('visibilitychange', () => {if (secret) tick();if (requestClockRunning) renderElapsed();});
    window.addEventListener('pageshow', () => {if (secret) tick();if (requestClockRunning) renderElapsed();});
    window.addEventListener('pagehide', () => expire({clearDuration:true}));

}
mountPasswordCard();
if(document.getElementById('edu-get'))mountPasswordCard('edu');
