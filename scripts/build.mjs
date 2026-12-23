import { mkdir,rm,cp,readFile,writeFile } from 'node:fs/promises';
import {readExtensionIdentity} from './extension-identity.mjs';
const root=new URL('../',import.meta.url);
await readExtensionIdentity();
const dist=new URL('dist/',root);
const html=await readFile(new URL('public/index.html',root),'utf8');
const {version}=JSON.parse(await readFile(new URL('package.json',root),'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Version must use X.Y.Z');
const extension=JSON.parse(await readFile(new URL('extension/manifest.json',root),'utf8'));
const {VERSION:extensionVersion}=await import('../extension/core.js');
if(extension.version!==version||extensionVersion!==version)throw new Error('Extension version differs from backend');
for(const name of ['popup.html','popup.js','popup-edu.js','options.html','options.js','core.js','background.js','expiry.js','ui.css'])await readFile(new URL('extension/'+name,root));

await rm(dist,{recursive:true,force:true});
await mkdir(dist,{recursive:true});
await cp(new URL('public/',root),dist,{recursive:true});
await writeFile(new URL('index.html',dist),html.replaceAll('__APP_VERSION__',version));
console.log(`Static UI v${version} built; Vercel API is in api/.`);
