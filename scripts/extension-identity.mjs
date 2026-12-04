import {createHash,createPublicKey} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export function extensionIdFromKey(key){
 if(typeof key!=='string'||!key||!/^[A-Za-z0-9+/]+={0,2}$/.test(key))throw new Error('Extension manifest key is missing or invalid');
 const bytes=Buffer.from(key,'base64');
 if(bytes.toString('base64')!==key)throw new Error('Extension manifest key must be canonical Base64');
 // Validate actual DER/SPKI public key, not an arbitrary hash seed.
 createPublicKey({key:bytes,format:'der',type:'spki'});
 const fingerprint=createHash('sha256').update(bytes).digest('hex');
 const id=fingerprint.slice(0,32).replace(/[0-9a-f]/g,c=>String.fromCharCode(97+Number.parseInt(c,16)));
 return {id,fingerprint};
}
export function validateExtensionIdentity(manifest,identity){
 const {id,fingerprint}=extensionIdFromKey(manifest.key);
 if(id!==identity.extensionId||fingerprint!==identity.publicKeySha256)throw new Error('Shared extension identity changed: preserve manifest.key and identity.json');
 return id;
}
export async function readExtensionIdentity(){
 const [manifest,identity]=await Promise.all(['manifest.json','identity.json'].map(name=>readFile(new URL('../extension/'+name,import.meta.url),'utf8').then(JSON.parse)));
 return validateExtensionIdentity(manifest,identity);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))console.log('CHROME_EXTENSION_IDS='+await readExtensionIdentity());
