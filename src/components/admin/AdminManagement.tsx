'use client';
import {useEffect,useRef,useState} from 'react';
import {RefreshCw,ShieldCheck,UserPlus,UserRoundX} from 'lucide-react';
import type {AccessOverview,AdminApi} from '@/lib/contracts';
import {errorMessage,isAbortError} from '@/lib/api';
import {ui} from '@/lib/ui';
import {SkeletonRows} from '@/components/Skeleton';

export function AdminManagement({api,onGuardChange}:{api:AdminApi;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void}){
 const [data,setData]=useState<AccessOverview|null>(null),[email,setEmail]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const generation=useRef(0),mounted=useRef(true);
 const operation=useRef(false);
 const requestController=useRef<AbortController|null>(null);
 async function refresh(){
   const request=++generation.current;requestController.current?.abort();const controller=new AbortController();requestController.current=controller;
   setLoading(true);setError('');
   try{if(!api.accessOverview)throw new Error('Admin management unavailable');const result=await api.accessOverview(controller.signal);if(request===generation.current&&mounted.current)setData(result)}
   catch(e){if(request===generation.current&&mounted.current&&!controller.signal.aborted&&!isAbortError(e))setError(errorMessage(e))}
   finally{if(request===generation.current&&mounted.current)setLoading(false)}
 }
 useEffect(()=>{mounted.current=true;void refresh();return()=>{mounted.current=false;++generation.current;requestController.current?.abort()}},[api]);
 useEffect(()=>{onGuardChange({dirty:!!email.trim(),busy});return()=>onGuardChange({dirty:false,busy:false})},[email,busy,onGuardChange]);
 async function update(target:string,active:boolean,fromForm=false){
   const normalized=target.trim().toLowerCase();
   if(operation.current||!api.setAdminAccess)return;
   if(!active&&!window.confirm('Revoke admin access for '+normalized+'?'))return;
   operation.current=true;setBusy(true);setError('');setNotice('');
   try{
     const result=await api.setAdminAccess(normalized,active);
     if(!mounted.current)return;
     if(fromForm&&email.trim().toLowerCase()===normalized)setEmail('');
     const changed='updated_at' in result;
     setNotice(changed?(active?'Admin access granted.':'Admin access revoked.'):'Admin access unchanged.');
     await refresh();
   }catch(e){if(mounted.current&&!isAbortError(e))setError(errorMessage(e))}
   finally{operation.current=false;if(mounted.current)setBusy(false)}
 }
 return <section className="grid gap-4">
   <div className={ui.pageHeading}>
     <div><h1 className={ui.pageTitle}>Admin access</h1><p className={ui.pageSub}>Manage who can review proposals and view private event data.</p></div>
     <button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={busy||loading} onClick={()=>void refresh()}><RefreshCw size={14}/> Refresh</button>
   </div>
   <div className={ui.card+' p-5 max-[820px]:p-4'}>
     <h2 className={ui.panelTitle}>Grant access</h2><p className={ui.panelSub+' mb-3'}>Enter a verified VIT email. No password is created here.</p>
     <form onSubmit={e=>{e.preventDefault();void update(email,true,true)}} className="flex flex-wrap items-end gap-2.5">
       <label htmlFor="admin-email" className={ui.label+' min-w-[min(100%,260px)] flex-1'}>Institutional email<input id="admin-email" type="email" placeholder="name@vit.ac.in" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy} className={ui.input}/></label>
       <button type="submit" className={ui.btn+' '+ui.btnPrimary+' max-[820px]:w-auto'} disabled={busy||loading||!data||!email.trim()}><UserPlus size={15}/> Grant admin access</button>
     </form>
     {error&&<p className={ui.error+' mt-3'} role="alert">{error}</p>}{notice&&<p role="status" className="mt-3 text-[12.5px] text-[#242873]">{notice}</p>}
   </div>
   <div className={ui.card+' p-5 max-[820px]:p-4'}><h2 className={ui.panelTitle}>Authorized accounts</h2><p className={ui.panelSub+' mb-3'}>Super Admins are protected.</p>
     {loading&&!data&&<SkeletonRows rows={4} label="Loading access records"/>}
     {data&&<div>
       {data.superAdmins.map(target=><div key={target} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9ebec] py-2.5 [overflow-wrap:anywhere]"><div><strong className="block text-[12.5px] font-medium text-[#495057]">{target}</strong><small className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#878a99]"><ShieldCheck size={14} className="text-[#2e3191]"/> Super Admin · Protected</small></div></div>)}
       {data.grants.map(grant=><div key={grant.email} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9ebec] py-2.5 [overflow-wrap:anywhere]"><div><strong className="block text-[12.5px] font-medium text-[#495057]">{grant.email}</strong><small className="mt-0.5 block text-[11.5px] text-[#878a99]">{grant.active?'Admin · Active':'Revoked'} · {new Date(grant.updated_at).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata'})}</small></div><button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={busy||loading} onClick={()=>void update(grant.email,!grant.active)}>{grant.active?<><UserRoundX size={15}/> Revoke</>:<><UserPlus size={15}/> Restore</>}</button></div>)}
     </div>}
   </div>
   <div className={ui.card+' p-5 max-[820px]:p-4'}><h2 className={ui.panelTitle}>Recent changes</h2><p className={ui.panelSub+' mb-3'}>Who granted or revoked access. The most recent 100 changes are shown.</p>{data&&data.history.length===0&&<p className="text-[12.5px] text-[#878a99]">No changes recorded yet.</p>}
    {data?.history.map(event=><div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9ebec] py-2.5 [overflow-wrap:anywhere]" key={event.id}><div><strong className="block text-[12.5px] font-medium text-[#495057]">{event.action==='granted'?'Granted':'Revoked'}: {event.target_email}</strong><small className="mt-0.5 block text-[11.5px] text-[#878a99]">By {event.actor_email} · {new Date(event.created_at).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})} IST</small></div></div>)}
   </div>
 </section>
}
