'use client';
import {useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, RefreshCw, ShieldCheck, CircleAlert, UsersRound, Building2, BarChart3, Search, Maximize2} from 'lucide-react';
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
import {consumeReturnHash} from '@/lib/auth';
import {readRoute,routeHash,type View,type WorkspaceRoute} from '@/lib/navigation';
export {ConfigurationError} from '@/components/auth/AuthGate';

const initials=(identity: {name:string})=>identity.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'A';
export function App({auth,api,microsoftEnabled=false,preview=false}:{auth:AuthPort;api:AdminApi;microsoftEnabled?:boolean;preview?:boolean}){
 const store=useMemo(()=>getSessionStore(auth,api),[auth,api]);
 const {gate,identity,notice,superAdmin,busy}=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot);
 const [route,setRoute]=useState<WorkspaceRoute>(()=>typeof window==='undefined'?{view:'overview'}:readRoute());
 const [refresh,setRefresh]=useState(0),[detailRefresh,setDetailRefresh]=useState(0),[mobileNav,setMobileNav]=useState(false);
 const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
 const [isMobile,setIsMobile]=useState(false);
 const [quickSearch,setQuickSearch]=useState('');const [searchOpen,setSearchOpen]=useState(false);
 const {view,status:initialStatus,selected}=route;
 const routeRef=useRef(route);
 const guard=useRef({dirty:false,busy:false});
 const [guardState,setGuardState]=useState({dirty:false,busy:false});
 const workspace=useRef<HTMLElement|null>(null);
 const setGuard=useCallback((value:{dirty:boolean;busy:boolean})=>{guard.current=value;setGuardState(value);},[]);
 function canLeave(){
   if(guard.current.busy)return false;
   return !guard.current.dirty||window.confirm('You have unsaved changes. Leave without saving?');
 }
 function updateRoute(next:WorkspaceRoute,write=true,replace=false){
   if(write&&routeHash(next)!==window.location.hash){
     const method=replace?'replaceState':'pushState';
     window.history[method](null,'',routeHash(next));
   }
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
   const restored=consumeReturnHash();
   if(restored){const next=readRoute(restored);routeRef.current=next;setRoute(next);}
   store.start();
   const onLost=()=>store.sessionLost();
   const onPermission=()=>void store.recheckPermissions();
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){setMobileNav(false);setSearchOpen(false)}};
   const onPageShow=(event:PageTransitionEvent)=>{if(event.persisted)store.resume()};
   const onVisibility=()=>{if(document.visibilityState==='visible')store.resume()};
   window.addEventListener('yantra:session-lost',onLost);window.addEventListener('yantra:permission-lost',onPermission);window.addEventListener('keydown',onKey);window.addEventListener('pageshow',onPageShow);document.addEventListener('visibilitychange',onVisibility);
   return()=>{window.removeEventListener('yantra:session-lost',onLost);window.removeEventListener('yantra:permission-lost',onPermission);window.removeEventListener('keydown',onKey);window.removeEventListener('pageshow',onPageShow);document.removeEventListener('visibilitychange',onVisibility)};
 },[store]);
 useEffect(()=>{
   if(gate!=='authorized'){setMobileNav(false);guard.current={dirty:false,busy:false};setGuardState({dirty:false,busy:false});}
 },[gate]);
 useEffect(()=>{
   const query=window.matchMedia('(max-width: 820px)');
   const update=()=>{setIsMobile(query.matches);if(!query.matches)setMobileNav(false);};
   update();query.addEventListener('change',update);
   return()=>query.removeEventListener('change',update);
 },[]);
 useEffect(()=>{
   if(gate==='authorized'&&!superAdmin&&view==='access')updateRoute({view:'overview'},true,true);
 },[gate,superAdmin,view]);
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
 function toggleSidebar(){
   if(typeof window!=='undefined'&&window.matchMedia('(max-width: 820px)').matches)setMobileNav(v=>!v);
   else setSidebarCollapsed(v=>!v);
 }
 async function toggleFullscreen(){
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
 }
 const navItems=[{view:'overview' as const,label:'Overview',icon:LayoutDashboard},{view:'proposals' as const,label:'Proposals',icon:ClipboardList},{view:'schedule' as const,label:'Schedule',icon:CalendarDays},{view:'venues' as const,label:'Venues',icon:Building2},{view:'analytics' as const,label:'Analytics',icon:BarChart3}];
 const searchItems=[...navItems,...(superAdmin?[{view:'access' as const,label:'Admin access',icon:UsersRound}]:[])];
 const searchMatches=searchItems.filter(item=>item.label.toLowerCase().includes(quickSearch.trim().toLowerCase()));
 function goFromSearch(next:View){if(guardState.busy)return;setQuickSearch('');setSearchOpen(false);navigate(next)}
 const pageTitle=selected?'Proposal detail':view==='overview'?'Overview':view==='schedule'?'Schedule':view==='venues'?'Venues':view==='analytics'?'Analytics':view==='access'?'Admin access':'Proposals';

 if(gate!=='authorized'||!identity){
   return <AuthGate state={{gate,identity,notice,superAdmin,busy}} microsoftEnabled={microsoftEnabled}
     onSignIn={provider=>void store.signIn(provider)} onSignOut={()=>void signOut()} onRetry={()=>void store.verify()} />;
 }
 const navBase='flex w-full min-h-[42px] items-center gap-[11px] rounded px-4 text-[13.5px] font-medium text-left transition-colors border-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed';
 const navIdle='bg-transparent text-[#c2c7ef] hover:bg-white/[0.08] hover:text-white';
 const navActive='bg-white/15 text-white';
 return <div className={'flex min-h-screen bg-[#f3f3f9] max-[820px]:block '+(sidebarCollapsed?'is-collapsed min-[821px]:grid min-[821px]:grid-cols-[70px_minmax(0,1fr)]':'min-[821px]:grid min-[821px]:grid-cols-[250px_minmax(0,1fr)]')}>
  <a href="#workspace-content" className="fixed z-[60] top-2 left-2 -translate-y-[160%] rounded border-2 border-[#2e3191] bg-white px-3 py-2 font-semibold focus:translate-y-0" onClick={event=>{event.preventDefault();workspace.current?.focus();}}>Skip to content</a>
  <aside className={'sidebar fixed inset-y-0 left-0 z-30 flex h-[100dvh] w-[min(270px,86vw)] flex-col overflow-auto rounded-r bg-[#2e3191] shadow-[0_2px_4px_rgba(15,34,58,0.12)] transition-[transform,visibility] duration-200 min-[821px]:sticky min-[821px]:top-0 min-[821px]:h-[100dvh] min-[821px]:w-auto min-[821px]:shrink-0 min-[821px]:translate-x-0 min-[821px]:visible '+(mobileNav?'is-open translate-x-0 visible':'-translate-x-[105%] invisible')} aria-label="Main navigation" id="admin-navigation">
   <div className="mb-2 flex h-[65px] shrink-0 items-center gap-2.5 border-b border-white/10 px-5 max-[820px]:h-[60px] max-[820px]:px-[18px]">
     <Brand compact={sidebarCollapsed}/>
   </div>
   <div className={'px-5 pb-[7px] pt-3.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9299d6] '+(sidebarCollapsed?'max-[820px]:block min-[821px]:hidden':'block')}>MENU</div>
   <nav className="grid gap-0.5 px-3.5 max-[820px]:gap-0.5">
    {navItems.map(item=>{
      const active=view===item.view;
      return <button key={item.view} type="button" className={navBase+' '+(active?navActive:navIdle)+(sidebarCollapsed?' min-[821px]:justify-center min-[821px]:px-0': '')} aria-current={active?'page':undefined} aria-label={item.label} title={item.label} disabled={guardState.busy} onClick={()=>navigate(item.view)}>
        <item.icon size={16} className={'shrink-0 '+(active?'text-white':'text-[#c2c7ef]')}/><span className={'nav-text '+(sidebarCollapsed?'min-[821px]:hidden':'')}>{item.label}</span>
      </button>;
    })}
    {superAdmin&&(()=>{const active=view==='access';return <button type="button" className={navBase+' '+(active?navActive:navIdle)+(sidebarCollapsed?' min-[821px]:justify-center min-[821px]:px-0':'')} aria-current={active?'page':undefined} aria-label="Admin access" title="Admin access" disabled={guardState.busy} onClick={()=>navigate('access')}><UsersRound size={16} className={'shrink-0 '+(active?'text-white':'text-[#c2c7ef]')}/><span className={'nav-text '+(sidebarCollapsed?'min-[821px]:hidden':'')}>Admin access</span></button>})()}
   </nav>
  </aside>
  {isMobile&&mobileNav&&<button aria-label="Close navigation" type="button" className="fixed inset-0 z-[25] border-0 bg-[#212529]/50" onClick={()=>setMobileNav(false)}></button>}
  <div className="min-h-screen min-w-0 bg-[#f3f3f9]">
   <header className="topbar sticky top-0 z-20 flex min-h-[65px] items-center justify-between gap-4 border-b border-[#e9ebec] bg-white px-5 shadow-[0_1px_2px_rgba(56,65,74,0.06)] max-[820px]:min-h-[60px] max-[820px]:px-3">
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
     <button className="icon-button mobile-menu inline-grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full border-0 bg-transparent text-[#495057] hover:bg-[#f3f6f9] hover:text-[#2e3191]" aria-label={mobileNav?'Close navigation':'Open navigation'} onClick={toggleSidebar} aria-expanded={isMobile?mobileNav:!sidebarCollapsed} aria-controls="admin-navigation"><Menu size={20}/></button>
     <div className="relative ml-1.5 hidden min-[821px]:flex w-[250px] max-w-full items-center max-[900px]:w-[200px]" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setSearchOpen(false)}}>
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 text-[#878a99]"/>
      <input type="search" value={quickSearch} aria-label="Search navigation" placeholder="Search..." autoComplete="off" disabled={guardState.busy} className="h-[38px] w-full rounded border border-transparent bg-[#f3f6f9] pl-9 pr-3 text-[13px] text-[#212529] placeholder:text-[#878a99] focus:border-[#2e3191]/45 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-[#2e3191]/10" onFocus={()=>setSearchOpen(true)} onChange={event=>{setQuickSearch(event.target.value);setSearchOpen(true)}} onKeyDown={event=>{if(event.key==='Enter'&&searchMatches[0]){event.preventDefault();goFromSearch(searchMatches[0].view)}}}/>
      {searchOpen&&!!quickSearch.trim()&&<div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded border border-[#e9ebec] bg-white p-1.5 shadow-[0_5px_10px_rgba(30,32,37,0.12)]">
       {searchMatches.length?searchMatches.map(item=><button type="button" key={item.view} className="flex w-full items-center gap-2 rounded bg-transparent px-2.5 py-2 text-left text-[13px] text-[#495057] hover:bg-[#f3f6f9] hover:text-[#2e3191]" onMouseDown={event=>event.preventDefault()} disabled={guardState.busy} onClick={()=>goFromSearch(item.view)}><item.icon size={15} className="text-[#878a99]"/><span>{item.label}</span></button>):<p className="m-0 px-2.5 py-2 text-[12px] text-[#878a99]">No pages found</p>}
      </div>}
     </div>
     <div className="hidden text-[14px] font-medium text-[#495057] max-[820px]:block"><strong>{pageTitle}</strong></div>
    </div>
    <div className="flex shrink-0 items-center gap-1">
     {selected&&<button type="button" className="inline-grid h-[38px] w-[38px] place-items-center rounded-full border-0 bg-transparent text-[#878a99] hover:bg-[#f3f6f9] hover:text-[#2e3191] disabled:opacity-55" title="Refresh proposal" aria-label="Refresh current view" disabled={guardState.busy} onClick={refreshView}><RefreshCw size={18}/></button>}
     <button type="button" className="hidden h-[38px] w-[38px] place-items-center rounded-full border-0 bg-transparent text-[#878a99] hover:bg-[#f3f6f9] hover:text-[#2e3191] min-[541px]:inline-grid" title="Toggle fullscreen" aria-label="Toggle fullscreen" onClick={()=>void toggleFullscreen()}><Maximize2 size={17}/></button>
     <div className="flex min-w-0 items-center gap-2.5 px-2">
      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#2e3191] text-[12px] font-semibold text-white">{initials(identity)}</span>
      <span className="grid min-w-0 gap-px max-[900px]:hidden"><strong className="max-w-[150px] truncate text-[12.5px] font-medium text-[#495057]">{identity.name}</strong><small className="inline-flex items-center gap-1 text-[10.5px] text-[#878a99]"><ShieldCheck size={11} className="text-[#2e3191]"/> {superAdmin?'Super Admin':'Administrator'}</small></span>
     </div>
     <button type="button" className="inline-grid h-[38px] w-[38px] place-items-center rounded-full border-0 bg-transparent text-[#878a99] hover:bg-[#f3f6f9] hover:text-[#2e3191] disabled:opacity-55" title="Sign out" aria-label="Sign out" onClick={()=>void signOut()} disabled={busy||guardState.busy}><LogOut size={17}/></button>
    </div>
   </header>
   {preview&&<div className="flex items-center gap-2 border-b border-[#fce3b7] bg-[#fef4e4] px-6 py-1.5 text-[12px] text-[#b58535] max-[820px]:px-3.5"><CircleAlert size={14} className="text-[#f7b84b]"/> <span><strong className="font-semibold text-[#9f7428]">Preview mode</strong> — synthetic sample data only.</span></div>}
   <main id="workspace-content" className="w-full min-w-0 px-6 pb-14 pt-[22px] outline-none max-[820px]:px-3.5 max-[820px]:pb-10 max-[820px]:pt-[18px]" tabIndex={-1} ref={workspace}>
    <div hidden={!!selected}>
      {view==='access'?(superAdmin?<AdminManagement api={api} onGuardChange={setGuard}/>:<p role="alert">This page requires Super Admin access.</p>):view==='overview'?<Dashboard api={api} onOpen={openProposal} onBrowse={status=>navigate('proposals',status)} onSchedule={()=>navigate('schedule')} refresh={refresh}/>:
         view==='analytics'?<AnalyticsTab api={api} refresh={refresh}/>:view==='venues'?<VenueManagement api={api} onGuardChange={setGuard} onChanged={()=>setRefresh(n=>n+1)}/>:view==='schedule'?<ScheduleWorkspace api={api} onOpen={openProposal} refresh={refresh} onGuardChange={setGuard}/>:<ProposalList key={view+':'+String(initialStatus)} api={api} onOpen={openProposal} initialStatus={initialStatus} refresh={refresh}/>}
    </div>
    {selected&&<ProposalDetail key={selected+':'+detailRefresh} api={api} id={selected} onBack={backToList} onChanged={()=>setRefresh(x=>x+1)} onGuardChange={setGuard} backLabel={view==='overview'?'Back to overview':view==='schedule'?'Back to schedule':'Back to proposals'}/>}
   </main>
  </div>
 </div>
}
