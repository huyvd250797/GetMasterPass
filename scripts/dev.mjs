import http from 'node:http';
import {handleExtensionRequest} from '../lib/extension-api.mjs';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {handleVersionRequest} from '../lib/version-api.mjs';
import {handleMasterDelivery} from '../lib/master-delivery.mjs';
import {handleAuthRequest,handleAdminRequest,handleHistoryRequest} from '../lib/auth-api.mjs';
import {createMasterReader} from '../lib/master-cache.mjs';
import {readMasterFromHrm} from '../lib/hrm-browser.mjs';
const localMasterReader=createMasterReader({reader:(env,options)=>readMasterFromHrm({...env,VERCEL:''},options)});
const port=Number(process.env.PORT||8787);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid PORT');
const host=`127.0.0.1:${port}`;
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error('Version must use X.Y.Z');
const html=(await readFile(new URL('../public/index.html',import.meta.url),'utf8')).replaceAll('__APP_VERSION__',version);
const masterJs=await readFile(new URL('../public/master.js',import.meta.url),'utf8');
const notifyJs=await readFile(new URL('../public/notifications.js',import.meta.url),'utf8');
const authJs=await readFile(new URL('../public/app-auth.js',import.meta.url),'utf8');
const styles=await readFile(new URL('../public/styles.css',import.meta.url),'utf8');
http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!==host){res.writeHead(403);res.end();return;}
  const path=new URL(req.url,`http://${host}`).pathname;
  if(req.method==='GET'&&['/','/app-auth.js','/master.js','/notifications.js','/styles.css'].includes(path)){
   res.writeHead(200,{'Content-Type':path==='/'?'text/html; charset=utf-8':path==='/styles.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'});
   res.end(path==='/'?html:path==='/master.js'?masterJs:path==='/notifications.js'?notifyJs:path==='/styles.css'?styles:authJs);return;
  }
  const handlers={'/api/extension':handleExtensionRequest,'/api/version':handleVersionRequest,'/api/auth':handleAuthRequest,'/api/admin':handleAdminRequest,'/api/history':handleHistoryRequest,'/api/edu-password':(request,options)=>handleMasterDelivery(request,{...options,passwordKind:'edu'}),'/api/master-password':handleMasterDelivery};
  if(!handlers[path]){res.writeHead(404);res.end();return;}
  const headers=new Headers();for(const [name,value] of Object.entries(req.headers))if(value!==undefined)headers.set(name,Array.isArray(value)?value.join(','):value);
  const init={method:req.method,headers};if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half';}
  const request=new Request(`http://${host}${req.url}`,init);
  const env={...process.env,VERCEL:'1'};
  const result=await handlers[path](request,{env,reader:localMasterReader});
  res.writeHead(result.status,Object.fromEntries(result.headers));
  for await(const chunk of Readable.fromWeb(result.body))res.write(chunk);res.end();
 }catch{res.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'SERVER_ERROR',version}));}
}).listen(port,'127.0.0.1',()=>console.log(`Open http://${host}`));
