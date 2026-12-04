import test from 'node:test';
import assert from 'node:assert/strict';
import {createExpiryScheduler,EXPIRY_ALARM} from './extension/expiry.js';
function fixture(){
 const alarms=[],timers=[],cancelled=[];let expired=0;
 const scheduler=createExpiryScheduler({chrome:{alarms:{create:async(name,info)=>alarms.push({name,...info}),clear:async name=>alarms.push({name,cleared:true})}},expire:async()=>{expired++;},clock:()=>100000,
  schedule:(fn,delay)=>{const t={fn,delay};timers.push(t);return t;},cancel:t=>cancelled.push(t)});
 return {scheduler,alarms,timers,cancelled,get expired(){return expired;}};
}
const ready={user:{username:'tester'},masterExpiresAt:189000,sessionExpiresAt:3700000};
test('expiry is scheduled at master deadline instead of waiting for a 30-second polling tick',async()=>{
 const h=fixture();await h.scheduler.sync(ready);
 assert.deepEqual(h.alarms.at(-1),{name:EXPIRY_ALARM,when:189000});assert.equal(h.timers.at(-1).delay,89000);assert.equal(h.alarms.at(-1).periodInMinutes,undefined);
 await h.timers.at(-1).fn();assert.equal(h.expired,1);
});
test('an earlier session deadline also wakes cleanup, and logout removes the alarm and timer',async()=>{
 const h=fixture();await h.scheduler.sync({...ready,sessionExpiresAt:120000});assert.equal(h.alarms.at(-1).when,120000);
 await h.scheduler.sync({user:null,masterExpiresAt:null,sessionExpiresAt:null});assert.equal(h.alarms.at(-1).cleared,true);assert.equal(h.cancelled.length,1);
 await h.timers[0].fn();assert.equal(h.expired,0);
});
test('an old deadline cannot expire a newer Get; concurrent scheduling preserves latest deadline',async()=>{
 const h=fixture();await h.scheduler.sync(ready);const old=h.timers[0];
 await Promise.all([h.scheduler.sync({...ready,masterExpiresAt:200000}),h.scheduler.sync({...ready,masterExpiresAt:300000})]);
 assert.equal(h.alarms.at(-1).when,300000);await old.fn();assert.equal(h.expired,0);await h.timers.at(-1).fn();assert.equal(h.expired,1);
});
