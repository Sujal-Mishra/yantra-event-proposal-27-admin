'use client';
import {useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, RefreshCw, ShieldCheck, X, CircleAlert, UsersRound, Building2, BarChart3} from 'lucide-react';
import type {AdminApi,AuthPort,Status} from '@/lib/contracts';
import {Dashboard} from '@/components/dashboard/Dashboard';
import {ProposalList} from '@/components/proposals/ProposalList';
import {ScheduleWorkspace} from '@/components/schedule/VenueSchedule';
import {AnalyticsTab} from '@/components/analytics/AnalyticsTab';
import {VenueManagement} from '@/components/venues/VenueManagement';
import {AdminManagement} from '@/components/admin/AdminManagement';
import {ProposalDetail} from '@/components/proposals/ProposalDetail';
import {Brand} from '@/components/Brand';
import {AuthGate} from '@/components/auth/AuthGate';
import {getSessionStore} from '@/lib/session';
import {readRoute,routeHash,type View,type WorkspaceRoute} from '@/lib/navigation';
export {ConfigurationError} from '@/components/auth/AuthGate';

const initials=(identity: {name:string})=>identity.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'A';
export function App({auth,api,microsoftEnabled=false,preview=false}:{auth:AuthPort;api:AdminApi;microsoftEnabled?:boolean;preview?:boolean}){
 const store=useMemo(()=>getSessionStore(auth,api),[auth,api]);
 const {gate,identity,notice,superAdmin,busy}=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot);
 const [route,setRoute]=useState<WorkspaceRoute>(()=>typeof window==='undefined'?{view:'overview'}:readRoute());
 const [refresh,setRefresh]=useState(0),[detailRefresh,setDetailRefresh]=useState(0),[mobileNav,setMobileNav]=useState(false);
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
 useEffect(()=>{
   store.start();
   const onLost=()=>store.sessionLost();
   const onPermission=()=>void store.recheckPermissions();
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setMobileNav(false)};
   const onPageShow=(event:PageTransitionEvent)=>{if(event.persisted)store.resume()};
   const onVisibility=()=>{if(document.visibilityState==='visible')store.resume()};
   window.addEventListener('yantra:session-lost',onLost);window.addEventListener('yantra:permission-lost',onPermission);window.addEventListener('keydown',onKey);window.addEventListener('pageshow',onPageShow);document.addEventListener('visibilitychange',onVisibility);
   return()=>{window.removeEventListener('yantra:session-lost',onLost);window.removeEventListener('yantra:permission-lost',onPermission);window.removeEventListener('keydown',onKey);window.removeEventListener('pageshow',onPageShow);document.removeEventListener('visibilitychange',onVisibility)};
 },[store]);
 useEffect(()=>{
   if(gate!=='authorized'){setMobileNav(false);guard.current={dirty:false,busy:false};}
 },[gate]);
 useEffect(()=>{
   if(gate==='authorized'&&!superAdmin&&routeRef.current.view==='access')updateRoute({view:'overview'});
 },[gate,superAdmin]);
 async function signOut(){
   if(!canLeave())return;
   const next:WorkspaceRoute={view:'overview'};
   window.history.replaceState(null,'',routeHash(next));routeRef.current=next;setRoute(next);
   await store.signOut();
 }
 function navigate(next:View,status?:Status){if(canLeave())updateRoute({view:next,status});}
 function openProposal(id:string){if(canLeave())updateRoute({...route,selected:id});}
 function backToList(){if(canLeave())updateRoute({view,status:initialStatus});}
 function refreshView(){if(!canLeave())return;setRefresh(value=>value+1);if(selected)setDetailRefresh(value=>value+1);}

 if(gate!=='authorized'||!identity){
   return <AuthGate state={{gate,identity,notice,superAdmin,busy}} microsoftEnabled={microsoftEnabled}
     onSignIn={provider=>void store.signIn(provider)} onSignOut={()=>void signOut()} onRetry={()=>void store.verify()} />;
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
