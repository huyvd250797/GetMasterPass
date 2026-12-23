export const EXPIRY_ALARM='master-expiry';
// One-shot alarm wakes a sleeping worker; a timer updates an already-running
// worker at the deadline. Neither asks HRM for a new password.
export function createExpiryScheduler({chrome,expire,clock=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout}){
 let timer,revision=0,writes=Promise.resolve();
 return {sync(state){
  const current=++revision;
  if(timer!==undefined)cancel(timer);timer=undefined;
  const deadlines=state.user?[state.sessionExpiresAt,state.masterExpiresAt,state.edu?.expiresAt].filter(n=>Number.isFinite(n)&&n>0):[];
  const deadline=deadlines.length?Math.min(...deadlines):null;
  if(deadline!==null){
   timer=schedule(()=>{if(current===revision)void expire().catch(()=>{});},Math.max(0,deadline-clock()));timer?.unref?.();
  }
  writes=writes.catch(()=>{}).then(async()=>{
   if(current!==revision)return;
   if(deadline===null)await chrome.alarms.clear(EXPIRY_ALARM);
   else await chrome.alarms.create(EXPIRY_ALARM,{when:deadline});
  });
  return writes;
 }};
}
