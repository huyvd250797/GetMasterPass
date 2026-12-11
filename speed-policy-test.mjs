import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('speed release preserves v2.6.3 wait policy and does not install a new request cutoff',async()=>{
 const read=name=>readFile(new URL(name,import.meta.url),'utf8');
 const [web,extension,reader,shared,api]=await Promise.all(['public/master.js','extension/core.js','lib/hrm-browser.mjs','lib/shared-master.mjs','lib/master-api.mjs'].map(read));
 assert.match(web,/AbortSignal\.timeout\(65000\)/);
 assert.match(extension,/action==='get'\?65000:20000/);
 assert.match(reader,/50000-\(performance\.now\(\)-started\)/);
 assert.match(shared,/clock\(\)-started<48000/);
 assert.doesNotMatch(api,/createGetBudget|timeoutMs|setTimeout/);
});
