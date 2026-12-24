import {createAuthClient} from '@neon/auth';
import {BetterAuthReactAdapter} from '@neon/auth/react/adapters';
import type {AuthPort,Provider} from './contracts';
export function createInstitutionalAuth(url:string):AuthPort{
 const endpoint=new URL(url);
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.hash||endpoint.search||!endpoint.pathname.endsWith('/auth'))throw new Error('NEXT_PUBLIC_NEON_AUTH_URL must be the HTTPS Neon Auth endpoint.');
 const client=createAuthClient(url,{adapter:BetterAuthReactAdapter({fetchOptions:{credentials:'include'}})});
 return {
   async session(){const {data,error}=await client.getSession();if(error)throw new Error('Unable to restore your session.');return data?.user?{name:data.user.name||data.user.email,email:data.user.email}:null},
   async signIn(provider:Provider){const {error}=await client.signIn.social({provider,callbackURL:window.location.origin});if(error)throw new Error('Institutional login could not be started.');return 'redirected' as const},
   async signOut(){const {error}=await client.signOut();if(error)throw new Error('Sign-out could not be completed.')},
   async token(){
     const {data,error}=await client.getSession();
     const cached=data?.session?(data.session as {token?:unknown}).token:undefined;
     if(!error&&typeof cached==='string'&&cached)return cached;
     const {data:tokenData,error:tokenError}=await client.token();
     if(tokenError||!tokenData?.token)throw new Error('Sign in required');
     return tokenData.token
   }
 }
}
