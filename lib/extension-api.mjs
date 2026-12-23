import {createCipheriv,createDecipheriv,createHmac,randomBytes} from 'node:crypto';
import {passwordKind} from './password-kind.mjs';
import {APP_VERSION} from './app-version.mjs';
import {handleAuthRequest} from './auth-api.mjs';
import {handleMasterDelivery} from './master-delivery.mjs';
import {appError,bodyJson,json,safeAppFailure} from './http.mjs';
import {checkConfig,cookieName,csrfFor} from './security.mjs';

const extensionId=/^[a-p]{32}$/;
function allowedOrigin(request,env){
 const header=request.headers.get('origin');
 const match=header===null?null:/^chrome-extension:\/\/([a-p]{32})$/.exec(header);
 const declared=request.headers.get('x-extension-id');
 // With host permissions some Chrome versions omit Origin. Custom-header
 // requests from ordinary web pages still face a denied CORS preflight.
 // The ID is an allowlist hint, not authentication; credentials/bearer + DB
 // validation remain mandatory regardless of whether Origin is present.
 const id=match?.[1]||(header===null&&extensionId.test(declared||'')?declared:null);
 const allowed=String(env.CHROME_EXTENSION_IDS||'').split(/[\s,]+/).filter(value=>extensionId.test(value));
 if(!id||!allowed.includes(id)||declared!==null&&declared!==id||request.method==='OPTIONS'&&!match)throw appError('EXTENSION_NOT_ALLOWED',403);
 return {origin:'chrome-extension://'+id,id};
}
const wrapKey=env=>createHmac('sha256',env.SESSION_SECRET).update('chrome-extension-token-v1').digest();
const aad=(id,origin)=>Buffer.from('extension-v1|'+id+'|'+origin);
export function sealExtensionToken(token,env,id,serverOrigin){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',wrapKey(env),iv);
 cipher.setAAD(aad(id,serverOrigin));
 const payload=Buffer.concat([cipher.update(token,'utf8'),cipher.final()]);
 return ['ext1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),payload.toString('base64url')].join('.');
}
export function openExtensionToken(value,env,id,serverOrigin){
 try{
  if(typeof value!=='string'||value.length>512)throw 0;
  const [v,iv,tag,body,...extra]=value.split('.');
  if(v!=='ext1'||extra.length||![iv,tag,body].every(s=>s&&/^[A-Za-z0-9_-]+$/.test(s)))throw 0;
  const ivBytes=Buffer.from(iv,'base64url'),tagBytes=Buffer.from(tag,'base64url');
  if(ivBytes.length!==12||tagBytes.length!==16)throw 0;
  const decipher=createDecipheriv('aes-256-gcm',wrapKey(env),ivBytes);decipher.setAAD(aad(id,serverOrigin));decipher.setAuthTag(tagBytes);
  const token=Buffer.concat([decipher.update(Buffer.from(body,'base64url')),decipher.final()]).toString('utf8');
  if(!/^[a-f0-9]{64}$/.test(token))throw 0;return token;
 }catch{throw appError('UNAUTHENTICATED',401);}
}
function cors(response,origin){
 const headers=new Headers(response.headers);headers.delete('set-cookie');
 headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');
 headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
 headers.set('Access-Control-Allow-Headers','Content-Type, Authorization, X-App-Version, X-Extension-Id');
 return new Response(response.body,{status:response.status,headers});
}
// Dedicated transport adapter: ordinary web routes retain cookie + same-origin + CSRF.
// No alternate HRM reader, admission, session or audit implementation.
export async function handleExtensionRequest(request,options={}){
 const env=options.env||process.env;let access;
 try{
  access=allowedOrigin(request,env);
  if(request.method==='OPTIONS'){
   if(request.headers.get('access-control-request-method')!=='POST')throw appError('FORBIDDEN',403);
   return cors(new Response(null,{status:204}),access.origin);
  }
  if(request.method!=='POST')return cors(json(405,{error:'METHOD_NOT_ALLOWED'},{Allow:'POST, OPTIONS'}),access.origin);
  if(request.headers.get('x-app-version')!==APP_VERSION)throw appError('VERSION_MISMATCH',409);
  checkConfig(env);
  const body=await bodyJson(request);
  if(!['login','session','logout','get'].includes(body.action))throw appError('INVALID_INPUT');
  const serverOrigin=new URL(request.url).origin;
  let token;
  if(body.action!=='login'){
   const authorization=request.headers.get('authorization')||'';
   if(!authorization.startsWith('Bearer '))throw appError('UNAUTHENTICATED',401);
   token=openExtensionToken(authorization.slice(7),env,access.id,serverOrigin);
  }
  const isGet=body.action==='get',isSession=body.action==='session';
  const kind=isGet?passwordKind(body.kind??'master'):'master';
  const internalHeaders={'Origin':serverOrigin,'X-Master-Request':'1','X-App-Version':APP_VERSION,'Content-Type':'application/json'};
  if(token){internalHeaders.Cookie=cookieName(request)+'='+token;internalHeaders['X-CSRF-Token']=csrfFor(token,env);}
  if(isGet)internalHeaders.Accept='application/x-ndjson';
  const internal=new Request(serverOrigin+(isGet?'/api/master-password':'/api/auth'),{
   method:isSession?'GET':'POST',headers:internalHeaders,
   ...(isSession?{}:{body:JSON.stringify(body.action==='login'?{action:'login',username:body.username,password:body.password}:body.action==='logout'?{action:'logout'}:{})})
  });
  const response=isGet?handleMasterDelivery(internal,{...options,passwordKind:kind}):await handleAuthRequest(internal,options);
  if(body.action==='login'&&response.ok){
   const cookie=response.headers.get('set-cookie')||'';
   const raw=/^[^=]+=([a-f0-9]{64});/.exec(cookie)?.[1];
   if(!raw)throw appError('UNAUTHENTICATED',401);
   const data=await response.json();delete data.csrfToken;
   return cors(json(200,{...data,extensionToken:sealExtensionToken(raw,env,access.id,serverOrigin)}),access.origin);
  }
  if(isSession&&response.ok){const data=await response.json();delete data.csrfToken;return cors(json(200,data),access.origin);}
  return cors(response,access.origin);
 }catch(error){const response=safeAppFailure(error);return access?cors(response,access.origin):response;}
}
