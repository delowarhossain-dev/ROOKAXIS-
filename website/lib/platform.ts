import { withBasePath } from './config';
import { apiError } from './api-error';
export type PlatformUser={id:string;name:string;email:string;emailVerified:boolean;isAnonymous?:boolean};
export type PlatformSession={user:PlatformUser;profile:{bio:string;country:string;locale:string;role:string};ratings:{pool:string;rating:number;deviation:number;games:number}[];activeGameId:string|null;matchmaking:{control:string;rated:boolean;joinedAt:string}|null;consent:{training:boolean}};
export type PlatformGame={fen:string;moves:{uci:string;san:string}[];whiteMs:number;blackMs:number;turn:'w'|'b';whiteId:string;blackId:string;control:string;rated?:boolean;status:string;result:{winner:'w'|'b'|null;reason:string}|null;drawOffer:string|null;paused:boolean;recoveryCount:number;serverNow:number};
export const platformPath=(path:string)=>withBasePath(path);
// Pages only serves the exported website. Other deployments may proxy /api.
export function isPagesPreview(hostname = window.location.hostname) {
  return hostname.toLowerCase().endsWith(".github.io");
}
export async function platformApi<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
  const response=await fetch(platformPath(path),{method,credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const content=response.headers.get('content-type')??'';
  if(!content.includes('application/json'))throw Error('The platform service is unavailable.');
  const value=await response.json();if(!response.ok)throw Error(apiError(value,'The request could not be completed.'));return value;
}
