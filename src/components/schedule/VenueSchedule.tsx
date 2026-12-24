'use client';
import {useEffect,useMemo,useState} from 'react';
import {AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock3, LayoutList, MapPin, RefreshCw, UsersRound, GanttChartSquare, ArrowUpRight, CalendarSearch} from 'lucide-react';
import type {AdminApi,EventType} from '@/lib/contracts';
import {typeLabels} from '@/lib/contracts';
import {errorMessage} from '@/lib/api';
import {dateLabel,timeLabel,todayIST} from '@/lib/time';
import {ProposalList} from '@/components/proposals/ProposalList';
import {QuickVenueChange} from '@/components/schedule/QuickVenueChange';
import type {VenueBookingSnapshot} from '@/lib/venueChange';
import {clock,dateShift,focusedHours,timelineRows,venueKey,dayStart,type ScheduleDay,type PositionedBooking} from '@/lib/venueSchedule';

const number=(n:number)=>n.toLocaleString('en-IN');
const ROW_HEIGHT=77;
function BookingBlock({booking,from,to,onOpen,onSmart}:{booking:PositionedBooking;from:number;to:number;onOpen:(id:string)=>void;onSmart:(booking:PositionedBooking)=>void}){
  const left=(Math.max(booking.start,from)-from)/(to-from)*100;
  const width=(Math.min(booking.end,to)-Math.max(booking.start,from))/(to-from)*100;
  const time=timeLabel(booking.start_at)+'–'+timeLabel(booking.end_at);
  const label=booking.event_title+' · '+booking.cc_name+' · '+dateLabel(booking.start_at)+' '+timeLabel(booking.start_at)+' – '+dateLabel(booking.end_at)+' '+timeLabel(booking.end_at)+' IST · '+number(booking.expected_capacity)+' expected participants'+(booking.clash?' · Venue conflict':'');
  const overnight=booking.start===0||booking.end===1440;
  return <button type="button" aria-label={'Open '+label} title={label} onClick={()=>onOpen(booking.id)} onContextMenu={event=>{event.preventDefault();event.currentTarget.focus({preventScroll:true});onSmart(booking)}} onKeyDown={event=>{if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();onSmart(booking)}}} aria-keyshortcuts="Shift+F10"
    className={'venue-booking booking-'+booking.type+(booking.clash?' is-clash':'')+(width<9?' is-short':'')}
    style={{left:left+'%',width:width+'%',top:8+booking.lane*ROW_HEIGHT}}>
    <span className="booking-title">{booking.clash&&<AlertTriangle size={14} aria-hidden="true"/>}{booking.event_title}</span>
    <span className="booking-meta">{time}{overnight?' · spans days':''}</span>
    <span className="booking-cap"><UsersRound size={13} aria-hidden="true"/>{number(booking.expected_capacity)} expected</span>
  </button>
}

export function ScheduleWorkspace({api,onOpen,refresh,onGuardChange}:{api:AdminApi;onOpen:(id:string)=>void;refresh:number;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void}){
 const [mode,setMode]=useState<'timeline'|'list'>('timeline');
 // Keep the timeline mounted while the established upcoming list is visible,
 // preserving the selected day and filters on returning from proposal detail.
 return <>
   <div hidden={mode!=='timeline'}><VenueSchedule api={api} onOpen={onOpen} refresh={refresh} onGuardChange={onGuardChange} onList={()=>setMode('list')}/></div>
   {mode==='list'&&<ProposalList api={api} onOpen={onOpen} refresh={refresh} schedule scheduleAction={<button className="button button-secondary" type="button" onClick={()=>setMode('timeline')}><GanttChartSquare size={18}/> Venue timeline</button>}/>}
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
   api.scheduleDay(requestedDate,controller.signal).then(day=>{if(!controller.signal.aborted)setData(day)}).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
   return()=>controller.abort();
 },[api,requestedDate,refresh,retry]);
 const rows=useMemo(()=>data?timelineRows(data.date,data.events,data.venues):[],[data]);
 const hours=useMemo(()=>focusedHours(rows),[rows]);
 const inventory=useMemo(()=>new Map((data?.inventory??[]).map(v=>[venueKey(v.name),v])),[data]);
 const from=windowMode==='full'?0:windowMode==='custom'?fromCustom:hours.from;
 const to=windowMode==='full'?1440:windowMode==='custom'?toCustom:hours.to;
 const visibleRows=rows.filter(row=>!venue||row.key===venue).map(row=>({...row,bookings:row.bookings.filter(b=>(!type||b.type===type)&&b.end>from&&b.start<to)}));
 // If filtering by type, keep only occupied rows unless one venue is selected.
 const displayed=type&&!venue?visibleRows.filter(row=>row.bookings.length):visibleRows;
 const visible=displayed.flatMap(row=>row.bookings);
 const conflictCount=visible.filter(b=>b.clash).length;
 const expected=visible.reduce((sum,b)=>sum+b.expected_capacity,0);
 const steps=[] as number[];for(let minute=from;minute<=to;minute+=60)steps.push(minute);
 // Every hour is at least 70px wide for legibility, even on a compact screen.
 const minWidth=Math.max(660,(to-from)/60*70);
 const dateText=dateLabel(date+'T12:00:00+05:30');
 const changeDate=(value:string)=>{setMoveNotice('');if(/^\d{4}-\d{2}-\d{2}$/.test(value))setRequestedDate(value)};
 function moved(booking:VenueBookingSnapshot){setSmart(null);setVenue('');setMoveNotice(booking.event_title+' moved to '+booking.preferred_venue+'. Event timing unchanged.');setRetry(v=>v+1)}
 return <section aria-labelledby="venue-title">
   <header className="page-heading"><div><p className="eyebrow">Approved events · Venue planning</p><h1 id="venue-title">Schedule</h1><p className="muted">See where and when events are booked, in Indian Standard Time.</p></div>
     <div className="page-actions"><button type="button" className="button button-secondary" onClick={()=>setRetry(v=>v+1)} disabled={loading}><RefreshCw size={17}/> Refresh</button><button type="button" className="button button-secondary" onClick={onList}><LayoutList size={18}/> Upcoming list</button></div>
   </header>
   {moveNotice&&<div className="detail-banner" role="status">{moveNotice}</div>}
   <section className="venue-toolbar panel" aria-label="Schedule filters">
     <div className="venue-date-group"><label className="fields"><span>Event date (IST)</span><div className="venue-date-controls">
       <button className="button button-secondary" type="button" aria-label="Previous day" onClick={()=>changeDate(dateShift(date,-1))}><ChevronLeft size={20}/></button>
       <input aria-label="Event date (IST)" type="date" value={date} onChange={e=>changeDate(e.target.value)}/>
       <button className="button button-secondary" type="button" aria-label="Next day" onClick={()=>changeDate(dateShift(date,1))}><ChevronRight size={20}/></button>
     </div></label><button type="button" className="button button-secondary venue-today" onClick={()=>changeDate(todayIST())}>Today</button></div>
     <label className="fields"><span>Venue</span><select aria-label="Filter schedule by venue" value={venue} onChange={e=>setVenue(e.target.value)}><option value="">All venues</option>{venue&&!rows.some(r=>r.key===venue)&&<option value={venue}>{venue}</option>}{rows.map(row=><option value={row.key} key={row.key}>{row.name}</option>)}</select></label>
     <label className="fields"><span>Event type</span><select aria-label="Filter schedule by event type" value={type} onChange={e=>setType(e.target.value as EventType|'')}><option value="">All types</option>{Object.entries(typeLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
     <label className="fields"><span>Time window</span><select aria-label="Time window" value={windowMode} onChange={e=>setWindowMode(e.target.value as typeof windowMode)}><option value="focus">Event hours</option><option value="full">Full 24 hours</option><option value="custom">Custom hours</option></select></label>
     {windowMode==='custom'&&<div className="venue-hours"><label className="fields"><span>From</span><select aria-label="Window start" value={fromCustom} onChange={e=>{const value=Number(e.target.value);setFromCustom(value);if(toCustom<=value)setToCustom(value+60)}}>{Array.from({length:24},(_,i)=><option key={i} value={i*60}>{clock(i*60)}</option>)}</select></label><label className="fields"><span>To</span><select aria-label="Window end" value={toCustom} onChange={e=>setToCustom(Number(e.target.value))}>{Array.from({length:24},(_,i)=>(i+1)*60).filter(i=>i>fromCustom).map(i=><option key={i} value={i}>{clock(i)}</option>)}</select></label></div>}
   </section>
   {loading&&<div className="panel venue-state" role="status"><RefreshCw size={21}/> Loading venue schedule…</div>}
   {!loading&&error&&<div className="panel venue-state" role="alert"><AlertTriangle size={22}/><p>{error}</p><button className="button button-secondary" onClick={()=>setRetry(v=>v+1)}>Retry</button></div>}
   {!loading&&!error&&data&&<>
     <div className="venue-stats" aria-live="polite">
       <div className="venue-stat"><CalendarDays size={19}/><div><small>Approved events</small><strong>{number(visible.length)}</strong></div></div>
       <div className="venue-stat"><MapPin size={19}/><div><small>Venues in use</small><strong>{number(displayed.filter(r=>r.bookings.length).length)}</strong></div></div>
       <div className="venue-stat"><UsersRound size={19}/><div><small>Expected participants</small><strong>{number(expected)}</strong><small>Total across visible events</small></div></div>
       <div className={'venue-stat'+(conflictCount?' conflicts':'')}><AlertTriangle size={19}/><div><small>Events with clashes</small><strong>{number(conflictCount)}</strong></div></div>
     </div>
     <section className="panel timeline-panel" aria-label="Venue booking timeline">
       <div className="timeline-heading"><div><h2>{dateText}</h2><p className="muted">Click to review a proposal. Right-click a booking for smart scheduling.</p></div><span className="timeline-zone"><Clock3 size={16}/> IST · {clock(from)}–{clock(to)}</span></div>
       {conflictCount>0&&<div className="timeline-conflict" role="status"><AlertTriangle size={18}/> {conflictCount} visible event{conflictCount===1?' has':'s have'} a venue overlap. Right-click a highlighted booking to find another available room.</div>}
       {displayed.length===0?<div className="empty-state"><CalendarDays size={30}/><strong>{rows.length?'No matching bookings':'No venues or approved bookings yet'}</strong><p className="muted">{rows.length?'Change the venue or event type filter.':'Approved events appear here automatically. The schedule is connected to the live proposal service.'}</p></div>:
       <><p className="venue-scroll-hint">Swipe or scroll horizontally to see later times.</p><div className="venue-scroll" role="region" aria-label="Scrollable venue timeline" tabIndex={0}>
         <div className="venue-grid" style={{'--timeline-width':minWidth+'px'} as React.CSSProperties}>
           <div className="venue-grid-head"><div className="venue-label venue-head-label">Venue</div><div className="venue-hours-axis">{steps.map(minute=><span className={minute===to?'axis-last':''} key={minute} style={{left:(minute-from)/(to-from)*100+'%'}}>{clock(minute)}</span>)}</div></div>
           {displayed.map(row=><div className="venue-grid-row" key={row.key}>
             <div className="venue-label"><strong>{row.name}</strong><small>{inventory.has(row.key)?inventory.get(row.key)!.capacity+' seats · '+inventory.get(row.key)!.building:'Unregistered venue'}</small><small>{row.bookings.length?row.bookings.length+' event'+(row.bookings.length===1?'':'s'):'No booking in view'}</small></div>
             <div className={'venue-track'+(inventory.has(row.key)?' registered-track':'')} style={{height:Math.max(92,row.lanes*ROW_HEIGHT+16),backgroundSize:(60/(to-from)*100)+'% 100%'}}>
                {(inventory.get(row.key)?.availability??[]).map(window=>{
                  const start=Math.max(from,(Date.parse(window.start_at)-dayStart(date))/60000);
                  const end=Math.min(to,(Date.parse(window.end_at)-dayStart(date))/60000);
                  return end>start?<span key={window.start_at} className="venue-available-range" title={'Configured availability '+timeLabel(window.start_at)+'–'+timeLabel(window.end_at)+' IST'} style={{left:(start-from)/(to-from)*100+'%',width:(end-start)/(to-from)*100+'%'}}/>:null;
                })}
                {row.bookings.length===0?<span className="venue-empty-track">{inventory.has(row.key)?inventory.get(row.key)!.availability.length?'No approved booking':'No availability configured':'No approved booking · availability unknown'}</span>:row.bookings.map(booking=><BookingBlock key={booking.id} booking={booking} from={from} to={to} onOpen={onOpen} onSmart={setSmart}/>)}
             </div>
           </div>)}
         </div>
       </div></>}
       <div className="venue-legend"><span><i className="legend-hackathon"/> Hackathon</span><span><i className="legend-workshop"/> Workshop</span><span><i className="legend-tech_competition"/> Competition</span><span><i className="legend-tech_talk"/> Tech talk</span><span><i className="legend-clash"/> Venue conflict</span><span><i className="legend-available"/> Configured availability</span></div>
       <p className="venue-note">Event blocks show expected participants; registered venue rows show configured seating capacity. Green tracks indicate configured availability, not a guarantee of a free slot. Unregistered rooms have unknown availability.</p>
     </section>
     {visible.length>0&&<section className="panel venue-agenda"><h2>Bookings in this view</h2><p className="muted">Full event names, exact dates and capacity are always readable here.</p>
        {visible.sort((a,b)=>a.start-b.start||a.event_title.localeCompare(b.event_title)).map(event=><div className="venue-agenda-item" key={event.id}><button type="button" className="venue-agenda-row" onClick={()=>onOpen(event.id)}>
           <span><strong>{event.event_title}</strong><small>{event.cc_name} · {event.preferred_venue||'Unassigned venue'}</small></span>
           <span><strong>{timeLabel(event.start_at)}–{timeLabel(event.end_at)} IST</strong><small>{dateLabel(event.start_at)}{dateLabel(event.end_at)!==dateLabel(event.start_at)?' – '+dateLabel(event.end_at):''}</small></span>
           <span className="agenda-cap"><UsersRound size={16}/> {number(event.expected_capacity)}<small>expected</small></span>
           {event.clash?<span className="agenda-conflict"><AlertTriangle size={15}/> Conflict</span>:<span className="agenda-clear" aria-hidden="true"/>}
           <ArrowUpRight size={17} aria-hidden="true"/>
        </button><button type="button" className="button button-secondary venue-smart-button" aria-label={'Smart scheduling for '+event.event_title} aria-haspopup="dialog" onClick={()=>setSmart(event)}><CalendarSearch size={17}/> Smart scheduling</button></div>)}
     </section>}
   </>}
   {smart&&<QuickVenueChange api={api} booking={smart} onClose={()=>setSmart(null)} onMoved={moved} onOpen={()=>{const id=smart.id;setSmart(null);onOpen(id)}} onGuardChange={onGuardChange}/>}
 </section>
}
