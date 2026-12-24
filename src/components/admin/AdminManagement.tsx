'use client';
import {useEffect,useRef,useState} from 'react';
import {RefreshCw,ShieldCheck,UserPlus,UserRoundX} from 'lucide-react';
import type {AccessOverview,AdminApi} from '@/lib/contracts';
import {errorMessage} from '@/lib/api';

export function AdminManagement({api,onGuardChange}:{api:AdminApi;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void}){
 const [data,setData]=useState<AccessOverview|null>(null),[email,setEmail]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const generation=useRef(0);
 const operation=useRef(false);
 async function refresh(){
   const request=++generation.current;setLoading(true);setError('');
   try{if(!api.accessOverview)throw new Error('Admin management unavailable');const result=await api.accessOverview();if(request===generation.current)setData(result)}
   catch(e){if(request===generation.current)setError(errorMessage(e))}
   finally{if(request===generation.current)setLoading(false)}
 }
 useEffect(()=>{void refresh();return()=>{++generation.current}},[api]);
 useEffect(()=>{onGuardChange({dirty:!!email.trim(),busy});return()=>onGuardChange({dirty:false,busy:false})},[email,busy,onGuardChange]);
 async function update(target:string,active:boolean){
   const normalized=target.trim().toLowerCase();
   if(operation.current||!api.setAdminAccess)return;
   if(!active&&!window.confirm('Revoke admin access for '+normalized+'?'))return;
   operation.current=true;setBusy(true);setError('');setNotice('');
   try{
     await api.setAdminAccess(normalized,active);
     if(active)setEmail('');setNotice(active?'Admin access granted.':'Admin access revoked.');
     await refresh();
   }catch(e){setError(errorMessage(e))}
   finally{operation.current=false;setBusy(false)}
 }
 return <section className="access-management">
   <div className="page-head"><div><div className="eyebrow">SUPER ADMIN</div><h1>Admin access</h1><p>Manage who can review proposals and see private event data.</p></div><button type="button" className="button button-secondary" disabled={busy||loading} onClick={()=>void refresh()}><RefreshCw size={17}/> Refresh</button></div>
   <div className="access-panel">
     <h2>Grant access</h2><p>Enter a verified VIT student or faculty email. The person can sign in using that account; no password is created here.</p>
     <form onSubmit={e=>{e.preventDefault();void update(email,true)}} className="access-form"><label htmlFor="admin-email">Institutional email<input id="admin-email" type="email" placeholder="name@vit.ac.in" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label><button type="submit" className="button button-primary" disabled={busy||loading||!data||!email.trim()}><UserPlus size={18}/> Grant admin access</button></form>
     {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p role="status" className="access-notice">{notice}</p>}
   </div>
   <div className="access-panel"><h2>Authorized accounts</h2><p>Super Admins are protected. Ordinary administrator permissions can be revoked.</p>
     {loading&&<p role="status">Loading access records…</p>}
     {data&&<div className="access-rows">
       {data.superAdmins.map(target=><div key={target} className="access-row"><div><strong>{target}</strong><small><ShieldCheck size={15}/> Super Admin · Protected</small></div></div>)}
       {data.grants.map(grant=><div key={grant.email} className="access-row"><div><strong>{grant.email}</strong><small>{grant.active?'Admin · Active':'Revoked'} · {new Date(grant.updated_at).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata'})}</small></div><button type="button" className="button button-secondary" disabled={busy||loading} onClick={()=>void update(grant.email,!grant.active)}>{grant.active?<><UserRoundX size={16}/> Revoke</>:<><UserPlus size={16}/> Restore</>}</button></div>)}
     </div>}
   </div>
   <div className="access-panel"><h2>Recent access changes</h2><p>Every grant and revocation records who performed it.</p>{data&&data.history.length===0&&<p>No changes recorded yet.</p>}
    {data?.history.map(event=><div className="access-row" key={event.id}><div><strong>{event.action==='granted'?'Granted':'Revoked'}: {event.target_email}</strong><small>By {event.actor_email} · {new Date(event.created_at).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})} IST</small></div></div>)}
   </div>
 </section>
}
