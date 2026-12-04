import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import {extensionIdFromKey,validateExtensionIdentity,readExtensionIdentity} from './scripts/extension-identity.mjs';
const manifest=JSON.parse(await readFile(new URL('./extension/manifest.json',import.meta.url),'utf8'));
const identity=JSON.parse(await readFile(new URL('./extension/identity.json',import.meta.url),'utf8'));
test('shared identity matches committed public key, fixed ID, server example and release version',async()=>{
 assert.equal(await readExtensionIdentity(),'bacfnnkfleabeilomjoflnikekbbcjkg');
 assert.equal(validateExtensionIdentity(manifest,identity),identity.extensionId);
 const pkg=JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8'));assert.equal(manifest.version,pkg.version);
 const sample=await readFile(new URL('./.env.example',import.meta.url),'utf8');assert.ok(sample.includes('CHROME_EXTENSION_IDS='+identity.extensionId));
 assert.doesNotMatch(manifest.key,/PRIVATE|-----/);
});
test('same unpacked public key produces same ID across folders, version changes and user machines',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'shared-extension-id-'));
 try{
  const ids=[];
  for(const name of ['computer-A/Downloads/extension','computer-B/Apps/extension']){
   const folder=join(dir,name);await mkdir(folder,{recursive:true});await writeFile(join(folder,'manifest.json'),JSON.stringify({...manifest,version:name.includes('A/')?'2.6.1':'2.6.2'}));
   const value=JSON.parse(await readFile(join(folder,'manifest.json'),'utf8'));ids.push(extensionIdFromKey(value.key).id);
  }
  assert.deepEqual(ids,[identity.extensionId,identity.extensionId]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('release guard refuses missing, malformed or accidentally replaced identity keys',()=>{
 assert.throws(()=>validateExtensionIdentity({...manifest,key:undefined},identity));
 assert.throws(()=>validateExtensionIdentity({...manifest,key:'bm90IGEga2V5'},identity));
 const {publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});const changed=publicKey.export({type:'spki',format:'der'}).toString('base64');
 assert.throws(()=>validateExtensionIdentity({...manifest,key:changed},identity),/identity changed/);
 assert.throws(()=>validateExtensionIdentity(manifest,{...identity,extensionId:'a'.repeat(32)}),/identity changed/);
});
