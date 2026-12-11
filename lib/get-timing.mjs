import {performance} from 'node:perf_hooks';
// Only caller-supplied static stage names and elapsed durations are collected.
export async function recordTiming(metrics,stage,work){
 const started=performance.now();
 try{return await work();}
 finally{if(metrics)metrics[stage]=Math.round((metrics[stage]||0)+Math.max(0,performance.now()-started));}
}
