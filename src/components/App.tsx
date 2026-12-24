'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft, ArrowRight, CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, RefreshCw, ShieldCheck, X, CircleAlert, LockKeyhole, UsersRound, Building2, BarChart3} from 'lucide-react';
import type {AdminApi,AuthPort,Identity,Provider,Status} from '@/lib/contracts';
import {errorMessage} from '@/lib/api';
import {Dashboard} from '@/components/dashboard/Dashboard';
import {ProposalList} from '@/components/proposals/ProposalList';
import {ScheduleWorkspace} from '@/components/schedule/VenueSchedule';
import {AnalyticsTab} from '@/components/analytics/AnalyticsTab';
import {VenueManagement} from '@/components/venues/VenueManagement';
import {AdminManagement} from '@/components/admin/AdminManagement';
import {ProposalDetail} from '@/components/proposals/ProposalDetail';
import {readRoute,routeHash,type View,type WorkspaceRoute} from '@/lib/navigation';

type Gate='checking'|'signed-out'|'authorized'|'denied'|'expired'|'error';
function Brand(){return <div className="brand"><div className="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div><div className="brand-text"><strong>YANTRA <span>'27</span></strong><small>EVENT OPERATIONS</small></div></div>}
function GateShell({children}:{children:React.ReactNode}){
 return <main className="login-shell">
  <section className="login-hero"><Brand/><div className="login-hero-content"><div className="eyebrow">CONTROL / 2027</div><h1>Every idea.<br/>One festival.</h1><p>The administrative workspace for the clubs, chapters and events shaping YANTRA '27.</p><div className="login-hero-rule"></div><div className="login-hero-caption"><ShieldCheck size={18}/> Institutional access only</div></div><div className="login-hero-foot">VIT VELLORE <span>EVENT PROPOSALS</span></div></section>
  <section className="login-form"><div className="login-card">{children}</div><small className="login-copy">YANTRA '27 · Organizing committee</small></section>
 </main>
}
export function ConfigurationError({message}:{message:string}){return <GateShell><div className="eyebrow">Setup required</div><h2>Connect your workspace.</h2><p>The admin interface needs the institutional authentication and proposal API origins.</p><div className="config-note"><CircleAlert size={18}/><span>{message}</span></div><p className="muted">No student or proposal records have been loaded.</p></GateShell>}
const initials=(identity:Identity)=>identity.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'A';
export function App({auth,api,microsoftEnabled=false,preview=false}:{auth:AuthPort;api:AdminApi;microsoftEnabled?:boolean;preview?:boolean}){
 const [gate,setGate]=useState<Gate>('checking'),[identity,setIdentity]=useState<Identity|null>(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [superAdmin,setSuperAdmin]=useState(false);
 const [route,setRoute]=useState<WorkspaceRoute>(readRoute),[refresh,setRefresh]=useState(0),[detailRefresh,setDetailRefresh]=useState(0),[mobileNav,setMobileNav]=useState(false);
 const {view,status:initialStatus,selected}=route;
 const routeRef=useRef(route);
 const guard=useRef({dirty:false,busy:false});
 const workspace=useRef<HTMLElement|null>(null);
 const setGuard=useCallback((value:{dirty:boolean;busy:boolean})=>{guard.current=value;},[]);
 function canLeave(){
   if(guard.current.busy)return false;
   return !guard.current.dirty||window.confirm('You have unsaved changes. Leave without saving?');
 }
 function updateRoute(next:WorkspaceRoute,write=true){
   if(write&&routeHash(next)!==window.location.hash)window.history.pushState(null,'',routeHash(next));
   routeRef.current=next;setRoute(next);setMobileNav(false);
   window.scrollTo(0,0);
   requestAnimationFrame(()=>workspace.current?.focus({preventScroll:true}));
 }
 useEffect(()=>{
   const onPop=()=>{
     const next=readRoute();
     if(routeHash(next)===routeHash(routeRef.current))return;
     if(!canLeave()){window.history.pushState(null,'',routeHash(routeRef.current));return;}
     updateRoute(next,false);
   };
   const beforeUnload=(event:BeforeUnloadEvent)=>{
     if(guard.current.dirty||guard.current.busy){event.preventDefault();event.returnValue='';}
   };
   window.addEventListener('popstate',onPop);window.addEventListener('hashchange',onPop);window.addEventListener('beforeunload',beforeUnload);
   return()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('hashchange',onPop);window.removeEventListener('beforeunload',beforeUnload);};
 },[]);
 const generation=useRef(0);const mounted=useRef(true);
 const operation=useRef(false);
 function clearWorkspace(){setSuperAdmin(false);setIdentity(null);setMobileNav(false);guard.current={dirty:false,busy:false};}
 async function restore(){
   const current=++generation.current;
   const valid=()=>mounted.current&&current===generation.current;
   setGate('checking');setNotice('');
   try{
    const user=await auth.session();if(!valid())return;
    if(!user){clearWorkspace();setGate('signed-out');return}
    const role=api.accessRole?await api.accessRole():{isAdmin:await api.role(),isSuperAdmin:false};if(!valid())return;
    const allowed=role.isAdmin===true;
    if(!allowed){clearWorkspace();setIdentity(user);setGate('denied');return}
    setSuperAdmin(role.isSuperAdmin===true);setIdentity(user);setGate('authorized');
    if(routeRef.current.view==='access'&&role.isSuperAdmin!==true)updateRoute({view:'overview'});
   }catch(error){if(valid()){clearWorkspace();setNotice(errorMessage(error));setGate('error')}}
 }
 useEffect(()=>{
   mounted.current=true;void restore();
   const onLost=()=>{++generation.current;clearWorkspace();setGate('expired');setNotice('Your session expired or your permissions changed. Sign in again to continue.')};
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setMobileNav(false)};
   window.addEventListener('yantra:session-lost',onLost);window.addEventListener('keydown',onKey);
   return()=>{mounted.current=false;++generation.current;window.removeEventListener('yantra:session-lost',onLost);window.removeEventListener('keydown',onKey)}
 },[auth,api]);
 async function signIn(provider:Provider){
   if(operation.current)return;operation.current=true;setBusy(true);setNotice('');
   try{await auth.signIn(provider);if(mounted.current)await restore()}catch{if(mounted.current)setNotice('Sign-in could not be started. Check your connection and retry.')}
   finally{operation.current=false;if(mounted.current)setBusy(false)}
 }
 async function signOut(){
   if(operation.current||!canLeave())return;operation.current=true;setBusy(true);++generation.current;clearWorkspace();
   const next:WorkspaceRoute={view:'overview'}; window.history.replaceState(null,'',routeHash(next));routeRef.current=next;setRoute(next);setGate('signed-out');setNotice('');
   try{await auth.signOut()}catch{if(mounted.current)setNotice('Sign-out was not confirmed. Please retry or close the browser session.')}
   finally{operation.current=false;if(mounted.current)setBusy(false)}
 }
 function navigate(next:View,status?:Status){if(canLeave())updateRoute({view:next,status});}
 function openProposal(id:string){if(canLeave())updateRoute({...route,selected:id});}
 function backToList(){if(canLeave())updateRoute({view,status:initialStatus});}
 function refreshView(){if(!canLeave())return;setRefresh(value=>value+1);if(selected)setDetailRefresh(value=>value+1);}

 if(gate!=='authorized'||!identity){
   return <GateShell>
     <div className="eyebrow"><LockKeyhole size={14}/> ADMIN ACCESS</div>
     {gate==='checking'?<><h2>Checking access.</h2><p role="status">Restoring your institutional session and verifying privileges.</p></>:
     gate==='denied'?<><h2>Access restricted.</h2><p>{identity?.email} is signed in, but this account does not have administrator authorization.</p><button type="button" className="button button-primary" disabled={busy} onClick={()=>void signOut()}>Sign out <LogOut size={17}/></button></>:
     <><h2>{gate==='expired'?'Sign in again.':gate==='error'?'Unable to verify access.':'Welcome, organizer.'}</h2><p>Use your verified VIT institutional account to access the proposal review workspace.</p>
     {notice&&<div className="auth-error" role="alert"><CircleAlert size={18}/>{notice}</div>}
     {gate==='error'&&<button className="button button-secondary" disabled={busy} onClick={()=>void restore()}>Retry verification <RefreshCw size={16}/></button>}
     <button type="button" className="button button-primary login-provider" onClick={()=>void signIn('google')} disabled={busy}><span className="provider-letter">G</span><span>{busy?'Connecting…':'Continue with Google'}</span><ArrowRight size={18}/></button>
     {microsoftEnabled&&<button type="button" className="button button-secondary login-provider" onClick={()=>void signIn('microsoft')} disabled={busy}>Continue with Microsoft <ArrowRight size={18}/></button>}
     {notice.startsWith('Sign-out was not confirmed')&&<button className="button button-ghost" onClick={()=>void signOut()} disabled={busy}>Retry sign-out</button>}</>}
     <div className="config-note"><ShieldCheck size={17}/><span>Permissions are verified by the proposal service. Signing in alone does not grant admin access.</span></div>
   </GateShell>
 }
 return <div className="app-shell">
  <a href="#workspace-content" className="skip-link" onClick={event=>{event.preventDefault();workspace.current?.focus();}}>Skip to content</a>
  <aside className={'sidebar'+(mobileNav?' is-open':'')} aria-label="Main navigation" id="admin-navigation">
   <Brand/>
   <div className="sidebar-label">WORKSPACE</div>
   <nav className="nav-list">
    {([{view:'overview',label:'Overview',icon:LayoutDashboard},{view:'proposals',label:'Proposals',icon:ClipboardList},{view:'schedule',label:'Schedule',icon:CalendarDays},{view:'venues',label:'Venues',icon:Building2},{view:'analytics',label:'Analytics',icon:BarChart3}] as const).map(item=><button key={item.view} type="button" className={'nav-item'+(view===item.view?' is-active':'')} aria-current={view===item.view?'page':undefined} onClick={()=>navigate(item.view)}><item.icon size={18}/>{item.label}</button>)}
    {superAdmin&&<button type="button" className={'nav-item'+(view==='access'?' is-active':'')} aria-current={view==='access'?'page':undefined} onClick={()=>navigate('access')}><UsersRound size={18}/> Admin access</button>}
   </nav>
   <div className="sidebar-foot"><div className="sidebar-label">SIGNED IN AS</div><div className="sidebar-user"><div className="user-avatar">{initials(identity)}</div><div className="user-info"><strong>{identity.name}</strong><small title={identity.email}>{identity.email}</small></div></div><button className="nav-item" type="button" onClick={()=>void signOut()} disabled={busy}><LogOut size={17}/> Sign out</button><div className="sidebar-footer-label">YANTRA / ADMIN 2027</div></div>
  </aside>
  {mobileNav&&<button aria-label="Close navigation" type="button" className="nav-scrim" onClick={()=>setMobileNav(false)}></button>}
  <div className="main-area">
   <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" aria-label={mobileNav?'Close navigation':'Open navigation'} onClick={()=>setMobileNav(v=>!v)} aria-expanded={mobileNav} aria-controls="admin-navigation">{mobileNav?<X size={22}/>:<Menu size={22}/>}</button><div className="breadcrumb"><span>Admin workspace</span><span>/</span><strong>{selected?'Proposal detail':view==='overview'?'Overview':view==='schedule'?'Schedule':view==='venues'?'Venues':view==='analytics'?'Analytics':view==='access'?'Admin access':'Proposals'}</strong></div></div><div className="topbar-actions"><span className="session-indicator"><ShieldCheck size={16}/> {superAdmin?'Super Admin':'Admin verified'}</span>{selected&&<button type="button" className="icon-button" title="Refresh proposal" aria-label="Refresh current view" onClick={refreshView}><RefreshCw size={18}/></button>}</div></header>
   {preview&&<div className="preview-banner"><CircleAlert size={18}/> <strong>Preview workspace:</strong> Synthetic sample proposals only. No live data is read or changed.</div>}
   <main id="workspace-content" className="content workspace-content" tabIndex={-1} ref={workspace}>
    <div hidden={!!selected}>
      {view==='access'?(superAdmin?<AdminManagement api={api} onGuardChange={setGuard}/>:<p role="alert">This page requires Super Admin access.</p>):view==='overview'?<Dashboard api={api} onOpen={openProposal} onBrowse={status=>navigate('proposals',status)} onSchedule={()=>navigate('schedule')} refresh={refresh}/>:
        view==='analytics'?<AnalyticsTab api={api} refresh={refresh}/>:view==='venues'?<VenueManagement api={api} onGuardChange={setGuard} onChanged={()=>setRefresh(n=>n+1)}/>:view==='schedule'?<ScheduleWorkspace api={api} onOpen={openProposal} refresh={refresh} onGuardChange={setGuard}/>:<ProposalList key={view+':'+String(initialStatus)} api={api} onOpen={openProposal} initialStatus={initialStatus} refresh={refresh}/>}
    </div>
    {selected&&<ProposalDetail key={selected+':'+detailRefresh} api={api} id={selected} onBack={backToList} onChanged={()=>setRefresh(x=>x+1)} onGuardChange={setGuard} backLabel={view==='overview'?'Back to overview':view==='schedule'?'Back to schedule':'Back to proposals'}/>}
   </main>
  </div>
 </div>
}
