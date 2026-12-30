import {createAuthClient} from '@neon/auth';
import {BetterAuthReactAdapter} from '@neon/auth/react/adapters';
import type {AuthPort,Provider} from './contracts';
import {normalizeAuthUrl} from './config';
export {normalizeAuthUrl} from './config';
export type AuthErrorKind='signed-out'|'network'|'unknown';
export class AuthError extends Error{
  readonly kind:AuthErrorKind;
  constructor(kind:AuthErrorKind,message:string){super(message);this.name='AuthError';this.kind=kind;}
}
function statusOf(error:unknown){
  if(!error||typeof error!=='object')return undefined;
  const value=error as {status?:unknown;statusCode?:unknown};
  return typeof value.status==='number'?value.status:typeof value.statusCode==='number'?value.statusCode:undefined;
}
function isRejected(error:unknown){
  const status=statusOf(error);
  if(status===401||status===403)return true;
  return status===undefined&&error instanceof Error&&/sign in|unauthori[sz]ed|not authenticated/i.test(error.message);
}
const returnHashKey='yantra:return-hash';
export function consumeReturnHash(){
  if(typeof window==='undefined')return null;
  try{
    const stored=window.sessionStorage.getItem(returnHashKey);
    if(!stored)return null;
    window.sessionStorage.removeItem(returnHashKey);
    if(!window.location.hash&&stored.startsWith('#/')){
      window.history.replaceState(null,'',stored);
      return stored;
    }
  }catch{}
  return null;
}
export function createInstitutionalAuth(url:string):AuthPort{
 const endpoint=normalizeAuthUrl(url);
 const client=createAuthClient(endpoint,{adapter:BetterAuthReactAdapter({fetchOptions:{credentials:'include'}})});
 return {
   async session(){
     try{
       const {data,error}=await client.getSession();
       if(error){if(isRejected(error))return null;throw new AuthError('network','Unable to restore your session. Check the connection and retry.');}
       return data?.user?{name:data.user.name||data.user.email,email:data.user.email}:null;
     }catch(error){
       if(error instanceof AuthError)throw error;
       if(isRejected(error))return null;
       throw new AuthError('network','Unable to restore your session. Check the connection and retry.');
     }
   },
   async signIn(provider:Provider){
     try{
       if(typeof window!=='undefined'){
         try{
           if(window.location.hash)window.sessionStorage.setItem(returnHashKey,window.location.hash);
           else window.sessionStorage.removeItem(returnHashKey);
         }catch{}
       }
       const callbackURL=typeof window==='undefined'?undefined:window.location.origin+window.location.pathname;
       const {error}=await client.signIn.social({provider,...(callbackURL?{callbackURL}:{})});
       if(error)throw error;
       return true;
     }catch(error){
       if(typeof window!=='undefined'){try{window.sessionStorage.removeItem(returnHashKey);}catch{}}
       if(error instanceof AuthError)throw error;
       throw new AuthError('network','Institutional login could not be started. Check the connection and retry.');
     }
   },
   async signOut(){
     try{
       const {error}=await client.signOut();
       if(error)throw error;
     }catch(error){
       if(error instanceof AuthError)throw error;
       throw new AuthError('network','Sign-out could not be completed.');
     }
   },
   async token(){
     try{
       const {data,error}=await client.token();
       if(error){if(isRejected(error))throw new AuthError('signed-out','Sign in required');throw new AuthError('network','The authentication service could not be reached. Please retry.');}
       if(!data?.token)throw new AuthError('signed-out','Sign in required');
       return data.token;
     }catch(error){
       if(error instanceof AuthError)throw error;
       if(isRejected(error))throw new AuthError('signed-out','Sign in required');
       throw new AuthError('network','The authentication service could not be reached. Please retry.');
     }
   }
 };
}
