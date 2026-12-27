export type Identity={expiresAt?:number;userId:string;name:string;organizationId:string;workspace:string};
export type AuthConfig={url:string};
export function secureOrigin(value:string){
  const url=new URL(value);
  if(url.origin!==value.replace(/\/$/,'')||url.username||url.password||(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname))))throw new Error('invalid_auth_origin');
  return url.origin;
}
/** Resolve the account and current membership at the issuer, never from request data. */
export function authAuthority(config:AuthConfig,fetcher:typeof fetch=fetch,credential:'bearer'|'cookie'='bearer',allowUnassigned=false){
  const origin=secureOrigin(config.url);
  return async(token:string):Promise<Identity>=>{
    if(!token||token.length>4096||/[\r\n]/.test(token))throw new Error('auth_required');
    const response=await fetcher(new URL('/api/auth/identity',origin),{headers:credential==='cookie'?{cookie:token}:{authorization:`Bearer ${token}`},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw new Error(response.status===401?'auth_required':'auth_unavailable');
    const identity=await response.json(),user=identity?.person,organizationId=identity?.active_organization_id??'';
    // Auth answers for API keys too; Forum takes a sign-in only.
    if(typeof user?.id!=='string'||!user.id||identity.credential?.kind!=='session'||typeof organizationId!=='string')throw new Error('auth_required');
    if(!organizationId&&!allowUnassigned)throw new Error('auth_required');
    return {userId:user.id,organizationId,name:(typeof user.name==='string'&&user.name.trim()?user.name:'Member').slice(0,120),workspace:organizationId};
  };
}
