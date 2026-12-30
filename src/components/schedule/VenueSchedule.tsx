'use client';
import {useEffect,useMemo,useState} from 'react';
import {AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock3, LayoutList, RefreshCw, UsersRound, GanttChartSquare, ArrowUpRight, CalendarSearch} from 'lucide-react';
import type {AdminApi,EventType} from '@/lib/contracts';
import {typeLabels} from '@/lib/contracts';
import {errorMessage,isAbortError} from '@/lib/api';
import {dateLabel,isIsoDate,timeLabel,todayIST} from '@/lib/time';
import {ProposalList} from '@/components/proposals/ProposalList';
import {QuickVenueChange} from '@/components/schedule/QuickVenueChange';
import type {VenueBookingSnapshot} from '@/lib/venueChange';
import {clock,dateShift,focusedHours,spansDays,timelineRows,venueKey,venueLabel,dayStart,type ScheduleDay,type PositionedBooking} from '@/lib/venueSchedule';
import {ui} from '@/lib/ui';
import {ScheduleSkeleton} from '@/components/Skeleton';

const number=(n:number)=>n.toLocaleString('en-IN');
const ROW_HEIGHT=77;
const bookingTone:Record<EventType,string>={
 hackathon:'border-[#aec9f9] border-l-[#3577f1] bg-[#e1ebfd]',
 workshop:'border-[#bfc5e8] border-l-[#2e3191] bg-[#e9eaf8]',
 tech_competition:'border-[#fce3b7] border-l-[#f7b84b] bg-[#fef4e4]',
 tech_talk:'border-[#bfc5e8] border-l-[#2e3191] bg-[#e9eaf8]',
};
function BookingBlock({booking,from,to,onOpen,onSmart}:{booking:PositionedBooking;from:number;to:number;onOpen:(id:string)=>void;onSmart:(booking:PositionedBooking)=>void}){
  const left=(Math.max(booking.start,from)-from)/(to-from)*100;
  const width=(Math.min(booking.end,to)-Math.max(booking.start,from))/(to-from)*100;
  const time=timeLabel(booking.start_at)+'–'+timeLabel(booking.end_at);
  const movable=booking.movable===true;
  const label=booking.event_title+' · '+booking.cc_name+' · '+dateLabel(booking.start_at)+' '+timeLabel(booking.start_at)+' – '+dateLabel(booking.end_at)+' '+timeLabel(booking.end_at)+' IST · '+number(booking.expected_capacity)+' expected participants'+(booking.clash?' · Venue conflict':'')+(movable?'':' · Not movable from timeline');
  const overnight=spansDays(booking);
  return <button type="button" aria-label={'Open '+label} title={label} onClick={()=>onOpen(booking.id)} onContextMenu={event=>{if(movable){event.preventDefault();event.currentTarget.focus({preventScroll:true});onSmart(booking)}}} onKeyDown={event=>{if(movable&&(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10'))){event.preventDefault();onSmart(booking)}}} aria-keyshortcuts={movable?'Shift+F10':undefined}
    className={'venue-booking booking-'+booking.type+' absolute flex h-16 min-w-0 cursor-pointer flex-col items-start justify-center gap-0.5 overflow-hidden whitespace-nowrap rounded border border-l-[3px] px-2 py-[7px] text-left text-[#495057] shadow-[0_1px_2px_rgba(56,65,74,0.08)] hover:z-[2] '+(booking.clash?'is-clash border-[#f9c1b6] border-l-[#f06548] bg-[#fde8e4] text-[#cc563d]':bookingTone[booking.type])}
    style={{left:left+'%',width:width+'%',top:8+booking.lane*ROW_HEIGHT}}>
    <span className="booking-title block w-full overflow-hidden text-ellipsis text-[12px] font-medium leading-snug">{booking.clash&&<AlertTriangle size={13} className="mr-1 inline" aria-hidden="true"/>}{booking.event_title}</span>
    <span className="booking-meta block max-w-full overflow-hidden text-ellipsis text-[10.5px] leading-tight tabular-nums">{time}{overnight?' · spans days':''}</span>
    <span className="booking-cap flex max-w-full items-center gap-1 overflow-hidden text-ellipsis text-[10.5px] leading-tight tabular-nums"><UsersRound size={12} aria-hidden="true"/>{number(booking.expected_capacity)} expected</span>
  </button>
}

export function ScheduleWorkspace({api,onOpen,refresh,onGuardChange}:{api:AdminApi;onOpen:(id:string)=>void;refresh:number;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void}){
 const [mode,setMode]=useState<'timeline'|'list'>('timeline');
 return <>
   <div hidden={mode!=='timeline'}><VenueSchedule api={api} onOpen={onOpen} refresh={refresh} onGuardChange={onGuardChange} onList={()=>setMode('list')}/></div>
   {mode==='list'&&<ProposalList api={api} onOpen={onOpen} refresh={refresh} schedule scheduleAction={<button className={ui.btn+' '+ui.btnSecondary} type="button" onClick={()=>setMode('timeline')}><GanttChartSquare size={16}/> Venue timeline</button>}/>}
 </>
}
function VenueSchedule({api,onOpen,refresh,onList,onGuardChange}:{api:AdminApi;onOpen:(id:string)=>void;refresh:number;onList:()=>void;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void}){
 const [smart,setSmart]=useState<PositionedBooking|null>(null),[moveNotice,setMoveNotice]=useState('');
 const [requestedDate,setRequestedDate]=useState<string|undefined>(); const [data,setData]=useState<ScheduleDay|null>(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [venue,setVenue]=useState(''),[type,setType]=useState<EventType|''>('');
 const [windowMode,setWindowMode]=useState<'focus'|'full'|'custom'>('focus'),[fromCustom,setFromCustom]=useState(480),[toCustom,setToCustom]=useState(1200);
 const date=requestedDate??data?.date??todayIST();
 useEffect(()=>{
   const controller=new AbortController();setLoading(true);setError('');
   if(!api.scheduleDay){setLoading(false);setError('The venue timeline API is not available.');return}
   api.scheduleDay(requestedDate,controller.signal).then(day=>{if(!controller.signal.aborted)setData(day)}).catch(err=>{if(!controller.signal.aborted&&!isAbortError(err))setError(errorMessage(err))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
   return()=>controller.abort();
 },[api,requestedDate,refresh,retry]);
 const rows=useMemo(()=>data?timelineRows(data.date,data.events,data.venues):[],[data]);
 const hours=useMemo(()=>focusedHours(rows),[rows]);
 const inventory=useMemo(()=>new Map((data?.inventory??[]).map(v=>[venueKey(v.name),v])),[data]);
 const from=windowMode==='full'?0:windowMode==='custom'?fromCustom:hours.from;
 const to=windowMode==='full'?1440:windowMode==='custom'?toCustom:hours.to;
 const visibleRows=rows.filter(row=>!venue||row.key===venue).map(row=>({...row,bookings:row.bookings.filter(b=>(!type||b.type===type)&&b.end>from&&b.start<to)}));
 const displayed=type&&!venue?visibleRows.filter(row=>row.bookings.length):visibleRows;
 const visible=displayed.flatMap(row=>row.bookings);
 const conflictCount=visible.filter(b=>b.clash).length;
 const expected=visible.reduce((sum,b)=>sum+b.expected_capacity,0);
 const steps=[] as number[];for(let minute=from;minute<=to;minute+=60)steps.push(minute);
 const minWidth=Math.max(660,(to-from)/60*70);
 const dateText=dateLabel(date+'T12:00:00+05:30');
 const changeDate=(value:string)=>{setMoveNotice('');if(isIsoDate(value))setRequestedDate(value)};
 function moved(booking:VenueBookingSnapshot){setSmart(null);setVenue('');setMoveNotice(booking.event_title+' moved to '+booking.preferred_venue+'. Event timing unchanged.');setRetry(v=>v+1)}
 function refreshSchedule(){setSmart(null);setMoveNotice('');setRetry(v=>v+1)}
 const displayVenue=(name:string)=>inventory.get(venueKey(name))?.name??venueLabel(name);
 const iconBtn=ui.iconBtn, fieldLabel=ui.label;
 const legend=[
  ['Hackathon','bg-[#e1ebfd] border-[#aec9f9]'],['Workshop','bg-[#e9eaf8] border-[#bfc5e8]'],['Competition','bg-[#fef4e4] border-[#fce3b7]'],['Tech talk','bg-[#e9eaf8] border-[#bfc5e8]'],['Venue conflict','bg-[#fde8e4] border-[#f9c1b6]'],['Configured availability','bg-[#e9eaf8] border-[#bfc5e8]'],
 ] as const;
 return <section aria-labelledby="venue-title">
   <header className={ui.pageHeading}><div><h1 id="venue-title" className={ui.pageTitle}>Schedule</h1><p className={ui.pageSub}>Approved events by venue and time, in IST.</p></div>
     <div className="flex flex-wrap items-center justify-end gap-2 max-[540px]:w-full max-[540px]:justify-start"><button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={()=>setRetry(v=>v+1)} disabled={loading}><RefreshCw size={14}/> Refresh</button><button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={onList}><LayoutList size={15}/> Upcoming list</button></div>
   </header>
   {moveNotice&&<div className={ui.banner} role="status">{moveNotice}</div>}
   <section className={ui.card+' mb-4 flex flex-wrap items-end gap-3.5 px-[18px] py-4 max-[820px]:gap-2.5 max-[820px]:p-3'} aria-label="Schedule filters">
     <div className="flex flex-wrap items-end gap-2 max-[820px]:w-full"><div className={fieldLabel}><label htmlFor="schedule-date">Event date (IST)</label><div className="flex items-center gap-1.5">
       <button className={iconBtn+' min-h-[36px] min-w-[36px]'} type="button" aria-label="Previous day" onClick={()=>changeDate(dateShift(date,-1))}><ChevronLeft size={18}/></button>
       <input id="schedule-date" aria-label="Event date (IST)" className={ui.input+' min-h-[36px] min-w-[138px] max-[540px]:min-w-0 max-[540px]:flex-1'} type="date" value={date} onChange={e=>changeDate(e.target.value)}/>
       <button className={iconBtn+' min-h-[36px] min-w-[36px]'} type="button" aria-label="Next day" onClick={()=>changeDate(dateShift(date,1))}><ChevronRight size={18}/></button>
     </div></div><button type="button" className={ui.btn+' '+ui.btnSecondary+' min-h-[36px]'} onClick={()=>changeDate(todayIST())}>Today</button></div>
     <label className={fieldLabel+' min-w-[140px] flex-1 max-[820px]:min-w-[calc(50%-6px)] max-[540px]:min-w-full'}><span>Venue</span><select aria-label="Filter schedule by venue" className={ui.input} value={venue} onChange={e=>setVenue(e.target.value)}><option value="">All venues</option>{venue&&!rows.some(r=>r.key===venue)&&<option value={venue}>{venue}</option>}{rows.map(row=><option value={row.key} key={row.key}>{row.name}</option>)}</select></label>
     <label className={fieldLabel+' min-w-[140px] flex-1 max-[820px]:min-w-[calc(50%-6px)] max-[540px]:min-w-full'}><span>Event type</span><select aria-label="Filter schedule by event type" className={ui.input} value={type} onChange={e=>setType(e.target.value as EventType|'')}><option value="">All types</option>{Object.entries(typeLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
     <label className={fieldLabel+' min-w-[140px] flex-1 max-[820px]:min-w-[calc(50%-6px)] max-[540px]:min-w-full'}><span>Time window</span><select aria-label="Time window" className={ui.input} value={windowMode} onChange={e=>setWindowMode(e.target.value as typeof windowMode)}><option value="focus">Event hours</option><option value="full">Full 24 hours</option><option value="custom">Custom hours</option></select></label>
     {windowMode==='custom'&&<div className="flex w-full gap-3 max-[540px]:flex-wrap"><label className={fieldLabel+' max-w-[200px] flex-1 max-[540px]:max-w-none'}><span>From</span><select aria-label="Window start" className={ui.input} value={fromCustom} onChange={e=>{const value=Number(e.target.value);setFromCustom(value);if(toCustom<=value)setToCustom(value+60)}}>{Array.from({length:24},(_,i)=><option key={i} value={i*60}>{clock(i*60)}</option>)}</select></label><label className={fieldLabel+' max-w-[200px] flex-1 max-[540px]:max-w-none'}><span>To</span><select aria-label="Window end" className={ui.input} value={toCustom} onChange={e=>setToCustom(Number(e.target.value))}>{Array.from({length:24},(_,i)=>(i+1)*60).filter(i=>i>fromCustom).map(i=><option key={i} value={i}>{clock(i)}</option>)}</select></label></div>}
   </section>
   {loading&&<ScheduleSkeleton/>}
   {!loading&&error&&<div className={ui.card+' flex flex-wrap items-center justify-center gap-3 p-6 text-[#878a99]'} role="alert"><AlertTriangle size={20}/><p>{error}</p><button className={ui.btn+' '+ui.btnSecondary} onClick={()=>setRetry(v=>v+1)}>Retry</button></div>}
   {!loading&&!error&&data&&<>
     <div className="mb-4 grid grid-cols-4 gap-4 max-[1000px]:grid-cols-2 max-[820px]:gap-2.5" aria-live="polite">
       {[{label:'Approved events',value:number(visible.length)},{label:'Venues in use',value:number(displayed.filter(r=>r.bookings.length).length)},{label:'Expected participants',value:number(expected)},{label:'Clashes',value:number(conflictCount),danger:true}].map(stat=><div key={stat.label} className="venue-stat flex min-w-0 items-center gap-2.5 rounded bg-white px-[18px] py-4 shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:px-3 max-[820px]:py-3"><div><small className="block text-[11.5px] font-medium uppercase leading-snug tracking-[0.03em] text-[#878a99]">{stat.label}</small><strong className={'mt-0.5 block text-[22px] font-medium leading-tight max-[820px]:text-[20px] '+(stat.danger?'text-[#cc563d]':'text-[#495057]')}>{stat.value}</strong></div></div>)}
     </div>
     <section className={ui.card+' overflow-hidden p-0'} aria-label="Venue booking timeline">
       <div className="flex flex-wrap items-center justify-between gap-3 px-[18px] pb-3 pt-4 max-[820px]:p-3.5"><div><h2 className="mb-0.5 text-[15px] font-medium text-[#495057]">{dateText}</h2><p className="text-[12px] text-[#878a99]">Click to review · right-click for smart scheduling</p></div><span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-[#878a99]"><Clock3 size={14}/> IST · {clock(from)}–{clock(to)}</span></div>
       {conflictCount>0&&<div className="mx-[18px] mb-3 flex items-center gap-2 rounded border border-[#f9c1b6] bg-[#fde8e4] px-3 py-2.5 text-[12px] leading-normal text-[#cc563d] max-[820px]:mx-3" role="status"><AlertTriangle size={16} className="shrink-0"/> {conflictCount} visible event{conflictCount===1?' has':'s have'} a venue overlap.</div>}
       {displayed.length===0?<div className={ui.empty+' mx-5 mb-5'}><CalendarDays size={22} className="text-[#adb5bd]"/><strong className="text-[13px] font-medium text-[#495057]">{rows.length?'No matching bookings':'No venues or approved bookings yet'}</strong><p>{rows.length?'Change the venue or event type filter.':'Approved events appear here automatically. The schedule is connected to the live proposal service.'}</p></div>:
       <><p className="mx-4 mb-2 hidden text-[11px] text-[#878a99] max-[820px]:block">Swipe or scroll horizontally to see later times.</p><div className="venue-scroll relative max-w-full overflow-x-auto overscroll-x-contain border-y border-[#e9ebec] [scrollbar-color:#ced4da_#f3f6f9]" role="region" aria-label="Scrollable venue timeline" tabIndex={0}>
         <div className="venue-grid grid w-full grid-cols-[180px_minmax(var(--timeline-width),1fr)] min-w-[calc(180px+var(--timeline-width))] pr-3.5 max-[820px]:grid-cols-[115px_minmax(var(--timeline-width),1fr)] max-[820px]:min-w-[calc(115px+var(--timeline-width))]" style={{'--timeline-width':minWidth+'px'} as React.CSSProperties}>
           <div className="venue-grid-head contents"><div className="venue-label venue-head-label sticky left-0 z-[5] flex min-w-0 flex-col justify-center gap-0.5 border-b border-r border-[#e9ebec] bg-[#f3f6f9] px-3.5 py-3 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#495057] [overflow-wrap:anywhere] max-[820px]:p-2.5">Venue</div><div className="venue-hours-axis relative min-h-[42px] border-b border-[#e9ebec] bg-[#f3f6f9]">{steps.map(minute=><span className={'absolute bottom-3 whitespace-nowrap text-[11px] font-medium tabular-nums text-[#878a99] '+(minute===from?'left-0 translate-x-0 pl-1.5':minute===to?'axis-last -translate-x-full pr-1.5':'-translate-x-1/2')} key={minute} style={{left:(minute-from)/(to-from)*100+'%'}}>{clock(minute)}</span>)}</div></div>
           {displayed.map(row=>{const room=inventory.get(row.key);return <div className="venue-grid-row contents" key={row.key}>
             <div className="venue-label sticky left-0 z-[4] flex min-w-0 flex-col justify-center gap-0.5 border-b border-r border-[#e9ebec] bg-[#f9fbfc] px-3.5 py-3 [overflow-wrap:anywhere] max-[820px]:p-2.5"><strong className="text-[12.5px] font-medium leading-snug text-[#495057] max-[820px]:text-[11.5px]">{row.name}</strong><small className="break-words text-[11px] leading-tight text-[#878a99] max-[820px]:text-[10.5px]">{room?room.capacity+' seats · '+room.building:'Unregistered venue'}</small><small className="break-words text-[11px] leading-tight text-[#878a99] max-[820px]:text-[10.5px]">{row.bookings.length?row.bookings.length+' event'+(row.bookings.length===1?'':'s'):'No booking in view'}</small></div>
             <div className={'venue-track relative min-w-0 border-b border-[#e9ebec] '+(room?'registered-track bg-[#f9fbfc]':'bg-white')} style={{height:Math.max(92,row.lanes*ROW_HEIGHT+16),backgroundSize:(60/(to-from)*100)+'% 100%',backgroundImage:'linear-gradient(to right, #eff2f7 1px, transparent 1px)'}}>
                {(room?.availability??[]).map(window=>{
                  const start=Math.max(from,(Date.parse(window.start_at)-dayStart(date))/60000);
                  const end=Math.min(to,(Date.parse(window.end_at)-dayStart(date))/60000);
                  return end>start?<span key={window.start_at} className="venue-available-range pointer-events-none absolute inset-y-0 border-x border-[#bfc5e8] bg-[#e9eaf8]" title={'Configured availability '+timeLabel(window.start_at)+'–'+timeLabel(window.end_at)+(spansDays({start_at:window.start_at,end_at:window.end_at})?' (through next day)':'')+' IST'} style={{left:(start-from)/(to-from)*100+'%',width:(end-start)/(to-from)*100+'%'}}/>:null;
                })}
                {row.bookings.length===0?<span className="venue-empty-track absolute left-[18px] top-[34px] z-[1] whitespace-nowrap text-[12px] text-[#adb5bd]">{room?(room.availability.length?'No approved booking':'No availability configured'):'No approved booking · availability unknown'}</span>:row.bookings.map(booking=><BookingBlock key={booking.id} booking={booking} from={from} to={to} onOpen={onOpen} onSmart={setSmart}/>)}
             </div>
           </div>})}
         </div>
       </div></>}
       <div className="flex flex-wrap gap-x-4 gap-y-2 px-[18px] pb-1.5 pt-3 text-[11.5px] text-[#878a99] max-[820px]:p-3">{legend.map(([label,colors])=><span key={label} className="flex items-center gap-1.5"><i className={'h-[11px] w-[11px] rounded-sm border '+colors}/> {label}</span>)}</div>
       <p className="m-0 px-[18px] pb-3.5 pt-1 text-[11px] leading-normal text-[#878a99] max-[820px]:px-3 max-[820px]:pb-3">Blocks show expected participants. Registered rooms show configured capacity; blue tracks show configured availability, not reserved slots. Archived rooms are hidden from schedule inventory and remain editable in Venue management.</p>
     </section>
     {visible.length>0&&<section className={ui.card+' mt-4 p-[18px] max-[820px]:p-3.5'}><h2 className="mb-1 text-[15px] font-medium text-[#495057]">Bookings in view</h2>
        {visible.sort((a,b)=>a.start-b.start||a.event_title.localeCompare(b.event_title)).map(event=><div className="venue-agenda-item flex items-center gap-2.5 border-t border-[#e9ebec] max-[820px]:block max-[820px]:pb-2.5" key={event.id}><button type="button" className="venue-agenda-row grid min-w-0 flex-1 grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(82px,0.5fr)_minmax(78px,auto)_17px] items-center gap-3 border-0 bg-white px-0.5 py-[11px] text-left text-[#495057] hover:bg-[#f9fbfc] max-[820px]:grid-cols-[minmax(0,1fr)_auto] max-[820px]:gap-[7px] max-[820px]:py-2.5" onClick={()=>onOpen(event.id)}>
           <span className="max-[820px]:col-start-1"><strong className="block break-words text-[12.5px] font-medium leading-snug">{event.event_title}</strong><small className="mt-0.5 block break-words text-[11.5px] leading-snug text-[#878a99]">{event.cc_name} · {displayVenue(event.preferred_venue)}</small></span>
           <span className="max-[820px]:col-start-1"><strong className="block break-words text-[12.5px] font-medium leading-snug">{timeLabel(event.start_at)}–{timeLabel(event.end_at)} IST</strong><small className="mt-0.5 block break-words text-[11.5px] leading-snug text-[#878a99]">{dateLabel(event.start_at)}{dateLabel(event.end_at)!==dateLabel(event.start_at)?' – '+dateLabel(event.end_at):''}</small></span>
           <span className="agenda-cap text-[12.5px] font-medium tabular-nums max-[820px]:col-start-2 max-[820px]:row-start-1"><UsersRound size={15} className="mr-1 inline"/> {number(event.expected_capacity)}<small className="mt-0.5 block break-words text-[11.5px] font-normal leading-snug text-[#878a99]">expected</small></span>
           {event.clash?<span className="agenda-conflict inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-medium text-[#cc563d] max-[820px]:col-start-1"><AlertTriangle size={14}/> Conflict</span>:<span className="max-[820px]:hidden" aria-hidden="true"/>}
           <ArrowUpRight size={16} aria-hidden="true" className="max-[820px]:col-start-2 max-[820px]:row-start-2 max-[820px]:justify-self-end"/>
        </button>{event.movable===true?<button type="button" className={ui.btn+' '+ui.btnSecondary+' venue-smart-button min-h-[32px] shrink-0 whitespace-nowrap text-[12px] max-[820px]:w-full'} aria-label={'Smart scheduling for '+event.event_title} aria-haspopup="dialog" onClick={()=>setSmart(event)}><CalendarSearch size={15}/> Smart scheduling</button>:<button type="button" className={ui.btn+' '+ui.btnSecondary+' venue-smart-button min-h-[32px] shrink-0 whitespace-nowrap text-[12px] max-[820px]:w-full'} disabled title="Past or longer-than-seven-day events can only be changed through proposal logistics. View the proposal instead.">Timing locked</button>}</div>)}
     </section>}
   </>}
   {smart&&<QuickVenueChange api={api} booking={smart} currentVenueLabel={displayVenue(smart.preferred_venue)} onRefreshSchedule={refreshSchedule} onClose={()=>setSmart(null)} onMoved={moved} onOpen={()=>{const id=smart.id;setSmart(null);onOpen(id)}} onGuardChange={onGuardChange}/>}
 </section>
}
