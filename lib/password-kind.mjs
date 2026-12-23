import {appError} from './http.mjs';
export function passwordKind(value='master'){
 if(value!=='master'&&value!=='edu')throw appError('INVALID_INPUT',400);
 return value;
}
export const sourceKind=env=>passwordKind(env.HRM_PASSWORD_KIND??'master');
export const getAction=kind=>passwordKind(kind)==='edu'?'GET_EDU':'GET_MASTER';
export const gateKey=(actorKey,kind)=>passwordKind(kind)==='edu'?actorKey+':edu':actorKey;
