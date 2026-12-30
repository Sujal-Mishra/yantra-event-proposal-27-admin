'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {BarChart3,RefreshCw} from 'lucide-react';
import type {AdminApi,Status,EventType} from '@/lib/contracts';
import {statusLabels,typeLabels} from '@/lib/contracts';
import {ApiError,errorMessage,isAbortError,validationDetails} from '@/lib/api';
import {dateLabel,isIsoDate} from '@/lib/time';
import {dateShift} from '@/lib/venueSchedule';
import {validAnalyticsRange,type AnalyticsGroup,type AnalyticsRange,type AnalyticsResult,type AnalyticsStatusCounts} from '@/lib/analytics';
import {ui} from '@/lib/ui';
import {AnalyticsSkeleton} from '@/components/Skeleton';

const statusOrder:Status[]=['approved','pending','under_consideration','rejected'];
const statusBarColor:Record<Status,string>={approved:'bg-[#2e3191]',pending:'bg-[#f7b84b]',under_consideration:'bg-[#299cdb]',rejected:'bg-[#f06548]'};
const fmt=(n:number)=>n.toLocaleString('en-IN',{maximumFractionDigits:1});
const hours=(n:number)=>n<60?fmt(n)+' min':fmt(n/60)+' h';
const proposals=(n:number)=>fmt(n)+' proposal'+(n===1?'':'s');
const pct=(n:number|null)=>n===null?'—':fmt(n)+'%';
const dayText=(d:string)=>dateLabel(d+'T12:00:00+05:30');
function rangeError(range:AnalyticsRange){
  if(!isIsoDate(range.from)||!isIsoDate(range.to))return 'Enter valid calendar dates in YYYY-MM-DD format.';
  if(range.from>range.to)return 'From must be on or before To.';
  if(!validAnalyticsRange(range))return 'Choose an inclusive range of 1–31 days.';
  return '';
}

function StatusBar({counts,total}:{counts:AnalyticsStatusCounts;total:number}){
  return <div className="flex h-2 w-full overflow-hidden rounded-sm bg-[#eff2f7]" aria-hidden="true">
    {statusOrder.filter(status=>counts[status]>0).map(status=><span key={status} className={'block h-full '+statusBarColor[status]} style={{width:(counts[status]/Math.max(total,1)*100)+'%'}}/>)}
  </div>;
}
function GroupList({rows,id,title,sub,typeLabel=false}:{rows:AnalyticsGroup[];id:string;title:string;sub:string;typeLabel?:boolean}){
  const [expanded,setExpanded]=useState(false);
  const max=Math.max(...rows.map(row=>row.total),1),show=expanded?rows:rows.slice(0,8),listId=id+'-list';
  return <section className={ui.card+' flex min-w-0 flex-col gap-3 p-5 max-[820px]:p-4'} aria-labelledby={id}>
    <header className="flex items-start justify-between gap-3 border-b border-[#e9ebec] pb-3">
      <div><h2 id={id} className={ui.panelTitle}>{title}</h2><p className={ui.panelSub}>{sub}</p></div>
      <span className="whitespace-nowrap rounded-sm bg-[#e9eaf8] px-2 py-1 text-[11px] font-medium text-[#2e3191]">{fmt(rows.length)} groups</span>
    </header>
    {!rows.length?<p className="text-[11.5px] text-[#878a99]">No proposals in this range.</p>:<div id={listId} className="grid gap-3">
      {show.map(row=><div key={row.label} className="grid gap-1">
        <div className="flex items-baseline justify-between gap-2.5">
          <strong className="break-words text-[12.5px] font-medium text-[#495057]">{typeLabel?typeLabels[row.label as EventType]??row.label:row.label}</strong>
          <span className="whitespace-nowrap text-[11.5px] text-[#878a99]">{proposals(row.total)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-sm bg-[#eff2f7]"><div className="h-full" style={{width:row.total/max*100+'%'}}><StatusBar counts={row.statuses} total={row.total}/></div></div>
        <small className="text-[11px] leading-normal text-[#878a99]">{fmt(row.statuses.approved)} approved{row.statuses.pending>0?' · '+fmt(row.statuses.pending)+' pending':''}{row.statuses.under_consideration>0?' · '+fmt(row.statuses.under_consideration)+' in review':''}{row.statuses.rejected>0?' · '+fmt(row.statuses.rejected)+' changes requested':''} · {fmt(row.expected_attendance)} expected participants</small>
      </div>)}
      {rows.length>8&&<button type="button" className={ui.btn+' '+ui.btnSecondary+' justify-self-start'} aria-expanded={expanded} aria-controls={listId} onClick={()=>setExpanded(x=>!x)}>{expanded?'Show fewer':'Show all '+fmt(rows.length)}</button>}
    </div>}
  </section>;
}
function Metrics({data}:{data:AnalyticsResult}){
  const s=data.summary;
  return <div className="grid grid-cols-4 gap-4 max-[1000px]:grid-cols-2 max-[820px]:gap-3" aria-label="Key analytics">
    {[
      {label:'Total proposals',value:fmt(s.total_proposals),sub:'Selected event dates'},
      {label:'Approved events',value:fmt(s.statuses.approved),sub:fmt(s.statuses.pending+s.statuses.under_consideration)+' awaiting decision'},
      {label:'Expected attendance',value:fmt(s.expected_attendance),sub:'Approved proposals'},
      {label:'Venue utilization',value:pct(s.utilization_percent),sub:s.available_minutes?hours(s.utilized_minutes)+' / '+hours(s.available_minutes)+' configured':'No opening hours configured'},
    ].map(m=><div key={m.label} className="analytics-metric grid min-w-0 gap-1 rounded bg-white px-[18px] py-4 text-[#495057] shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:p-3.5">
      <small className="text-[11.5px] font-medium uppercase tracking-[0.03em] text-[#878a99]">{m.label}</small>
      <strong className="text-[22px] font-medium leading-tight tabular-nums text-[#495057] break-words max-[820px]:text-[20px]">{m.value}</strong>
      <span className="text-[11.5px] leading-snug text-[#878a99]">{m.sub}</span>
    </div>)}
  </div>
}
function ReviewStatus({data}:{data:AnalyticsResult}){
  return <section className={ui.card+' flex min-w-0 flex-col gap-3 p-5 max-[820px]:p-4'} aria-labelledby="analytics-status-heading">
    <header className="border-b border-[#e9ebec] pb-3"><h2 id="analytics-status-heading" className={ui.panelTitle}>Review status</h2><p className={ui.panelSub}>Proposal outcomes in the selected range</p></header>
    <div className="flex items-baseline gap-1.5 text-[#495057]"><strong className="text-[24px] font-medium">{fmt(data.summary.total_proposals)}</strong><span className="text-[12px] text-[#878a99]">proposals</span></div>
    <StatusBar counts={data.summary.statuses} total={data.summary.total_proposals}/>
    <div className="grid gap-2">{statusOrder.map(status=><div key={status} className="grid grid-cols-[10px_1fr_auto] items-center gap-2 text-[12.5px] text-[#495057]"><i className={'h-2 w-2 rounded-sm '+statusBarColor[status]}/><span>{statusLabels[status]}</span><strong className="font-medium tabular-nums">{fmt(data.summary.statuses[status])}</strong></div>)}</div>
  </section>
}
function DailyAttendance({data}:{data:AnalyticsResult}){
  const max=Math.max(...data.by_day.map(day=>day.expected_attendance),1);
  return <section className={ui.card+' flex min-w-0 flex-col gap-3 p-5 max-[820px]:p-4'} aria-labelledby="analytics-daily-heading">
    <header className="border-b border-[#e9ebec] pb-3"><h2 id="analytics-daily-heading" className={ui.panelTitle}>Daily activity</h2><p className={ui.panelSub}>Approved attendance by event date</p></header>
    {data.summary.total_proposals===0?<p className="text-[11.5px] text-[#878a99]">No proposals in this range.</p>:<div className="grid max-h-[500px] gap-3 overflow-y-auto pr-0.5" role="region" aria-label="Daily activity by date" tabIndex={0}>{data.by_day.map(day=><div key={day.date} className="analytics-day grid grid-cols-[minmax(135px,1.4fr)_minmax(45px,1fr)_minmax(30px,auto)] items-center gap-2.5 max-[820px]:grid-cols-[minmax(104px,1.3fr)_minmax(25px,1fr)_auto]">
      <div><strong className="block text-[12.5px] font-medium text-[#495057]">{dayText(day.date)}</strong><small className="mt-0.5 block text-[11px] text-[#878a99]">{proposals(day.total)} · {fmt(day.statuses.approved)} approved</small></div>
      <div className="block h-2 overflow-hidden rounded-sm bg-[#eff2f7]"><span className="block h-full rounded-sm bg-[#2e3191]" aria-hidden="true" style={{width:(day.expected_attendance/max*100)+'%'}}/></div>
      <strong className="analytics-day-count text-right text-[12.5px] font-medium tabular-nums text-[#495057]">{fmt(day.expected_attendance)}</strong>
    </div>)}</div>}
    {data.summary.total_proposals>0&&!data.summary.expected_attendance&&<p className="text-[11.5px] text-[#878a99]">No approved expected attendance in this range.</p>}
  </section>
}
function VenueUse({data}:{data:AnalyticsResult}){
 return <section className={ui.card+' flex min-w-0 flex-col gap-3 p-5 max-[820px]:p-4'} aria-labelledby="analytics-venue-heading">
   <header className="border-b border-[#e9ebec] pb-3"><h2 id="analytics-venue-heading" className={ui.panelTitle}>Venue utilization</h2><p className={ui.panelSub}>Occupied time vs. configured opening hours</p></header>
   <div className="grid grid-cols-3 gap-3 rounded bg-[#f3f6f9] p-3 max-[820px]:grid-cols-1 max-[820px]:gap-2">
     <div><small className="block text-[11px] text-[#878a99]">Active registered rooms</small><strong className="mt-0.5 block text-[16px] font-medium text-[#495057]">{fmt(data.summary.registered_venues)}</strong></div>
     <div><small className="block text-[11px] text-[#878a99]">Rooms with configured hours</small><strong className="mt-0.5 block text-[16px] font-medium text-[#495057]">{fmt(data.summary.configured_venues)}</strong></div>
     <div><small className="block text-[11px] text-[#878a99]">Booked time outside configured hours</small><strong className="mt-0.5 block text-[16px] font-medium text-[#495057]">{hours(data.summary.outside_availability_minutes)}</strong></div>
   </div>
   {data.summary.venues_without_configured_hours_with_bookings>0&&<p className="rounded bg-[#fef4e4] px-3 py-2.5 text-[12px] leading-normal text-[#b58535]">{fmt(data.summary.venues_without_configured_hours_with_bookings)} {data.summary.venues_without_configured_hours_with_bookings===1?'venue has':'venues have'} bookings but no configured hours. Their utilization is unknown, not 0%.</p>}
   {data.venues.length>0&&<p className="text-[11.5px] text-[#878a99] min-[821px]:hidden">Swipe horizontally to compare all venue metrics.</p>}
   {!data.venues.length?<p className="text-[11.5px] text-[#878a99]">No registered rooms or approved venue bookings in this range.</p>:<div className="overflow-auto rounded border border-[#e9ebec]" tabIndex={0} role="region" aria-label="Venue utilization table">
    <table className="w-full min-w-[720px] border-collapse text-[12.5px]"><thead><tr className="bg-[#f3f6f9] text-left text-[11px] font-semibold uppercase tracking-[0.03em] text-[#495057]"><th className="px-3 py-2.5">Venue</th><th className="px-3 py-2.5">Bookings</th><th className="px-3 py-2.5">Booked / opening hours</th><th className="px-3 py-2.5">Utilization</th><th className="px-3 py-2.5">Outside hours / overlap</th></tr></thead>
    <tbody>{data.venues.map((v,index)=><tr key={`${v.venue_id ?? 'legacy'}:${v.name}:${index}`} className="border-t border-[#e9ebec] text-[#495057]"><th scope="row" className="min-w-[160px] px-3 py-2.5 text-left font-medium [overflow-wrap:anywhere]"><strong className="block text-[12.5px] font-medium">{v.name}</strong><small className="mt-0.5 block text-[11px] font-normal text-[#878a99]">{!v.registered?'Unregistered':v.capacity===null?'Capacity unknown':fmt(v.capacity)+' seats'+(v.building?' · '+v.building:'')}{v.active===false?' · Archived':''}</small></th>
      <td className="px-3 py-2.5">{fmt(v.approved_bookings)}<small className="mt-0.5 block text-[11px] text-[#878a99]">{fmt(v.expected_attendance)} expected</small></td>
      <td className="px-3 py-2.5">{hours(v.booked_minutes)} / {v.available_minutes?hours(v.available_minutes):'—'}</td>
      <td className="px-3 py-2.5">{v.utilization_percent===null?<span className="text-[#878a99]">No hours configured</span>:<div className="flex items-center gap-2"><span className="block h-2 w-[78px] shrink-0 overflow-hidden rounded-sm bg-[#eff2f7]" aria-hidden="true"><i className="block h-full rounded-sm bg-[#2e3191]" style={{width:v.utilization_percent+'%'}}/></span><strong className="whitespace-nowrap text-[12.5px] font-medium">{pct(v.utilization_percent)}</strong></div>}</td>
      <td className="px-3 py-2.5">{hours(v.outside_availability_minutes)}<small className="mt-0.5 block text-[11px] text-[#878a99]">{hours(v.overlap_excess_minutes)} overlap excess</small></td>
    </tr>)}</tbody></table></div>}
   <p className="text-[11.5px] leading-normal text-[#878a99]">Overlaps are counted once. Overnight bookings are clipped to the range.</p>
 </section>
}
export function AnalyticsTab({api,refresh}:{api:AdminApi;refresh:number}){
  const [appliedRange,setAppliedRange]=useState<AnalyticsRange|null>(null);
  const [draft,setDraftState]=useState<AnalyticsRange>(()=>({from:'',to:''}));
  const draftDirty=useRef(false);
  const [draftDirtyFlag,setDraftDirtyFlag]=useState(false);
  const [data,setData]=useState<AnalyticsResult|null>(null),[loading,setLoading]=useState(true);
  const [error,setError]=useState<{message:string;retryable:boolean}|null>(null),[filterError,setFilterError]=useState('');
  const [revision,setRevision]=useState(0);
  const requestId=useRef(0);
  function markDirty(value:boolean){draftDirty.current=value;setDraftDirtyFlag(value);}
  function setDraft(next:AnalyticsRange,dirty=true){markDirty(dirty);setDraftState(next);setFilterError('');}
  useEffect(()=>{
    const id=++requestId.current,controller=new AbortController();
    let timedOut=false,activeRequest=true;
    const timer=setTimeout(()=>{if(id===requestId.current){timedOut=true;controller.abort();}},15_000);
    setLoading(true);setError(null);setData(null);
    if(!api.analytics){clearTimeout(timer);setLoading(false);setError({message:'Analytics service is unavailable.',retryable:false});return}
    api.analytics(appliedRange??undefined,controller.signal).then(next=>{
      if(id!==requestId.current||controller.signal.aborted)return;
      setData(next);
      if(!draftDirty.current){setDraftState({from:next.range.from,to:next.range.to});setFilterError('');}
    }).catch(err=>{
      if(id!==requestId.current)return;
      if(controller.signal.aborted&&!timedOut)return;
      if(timedOut){setError({message:'The analytics request timed out. Please retry.',retryable:true});return}
      if(isAbortError(err))return;
      if(err instanceof ApiError&&err.code==='VALIDATION_ERROR'){
        const details=validationDetails(err.details),parts=[...details.form,...details.fields];
        if(parts.length){setFilterError(parts.join(' • '));return}
      }
      const retryable=!(err instanceof ApiError)||err.status===0||err.status===429||err.status>=500;
      setError({message:errorMessage(err),retryable});
    }).finally(()=>{clearTimeout(timer);if(id===requestId.current&&activeRequest)setLoading(false)});
    return()=>{activeRequest=false;clearTimeout(timer);controller.abort()};
  },[api,appliedRange,revision,refresh]);
  function apply(event:FormEvent){
    event.preventDefault();
    const problem=rangeError(draft);
    if(problem){setFilterError(problem);return}
    setFilterError('');markDirty(false);setAppliedRange({...draft});
  }
  function preset(days:number){
    if(!isIsoDate(draft.from)){setFilterError('Enter a valid From date first.');return}
    const to=dateShift(draft.from,days-1);
    if(!to){setFilterError('Choose an inclusive range of 1–31 days.');return}
    const next={from:draft.from,to},problem=rangeError(next);
    if(problem){setFilterError(problem);return}
    setDraftState(next);markDirty(false);setFilterError('');setAppliedRange(next);
  }
  function useDefault(){
    markDirty(false);setFilterError('');
    if(appliedRange)setAppliedRange(null);
    else if(data)setDraftState({from:data.range.from,to:data.range.to});
  }
  const zone=data?.range.time_zone==='Asia/Kolkata'?'IST':data?.range.time_zone;
  return <section className="grid gap-4" aria-labelledby="analytics-title" aria-busy={loading}>
    <header className={ui.pageHeading}><div><h1 id="analytics-title" className={ui.pageTitle}>Analytics</h1><p className={ui.pageSub}>Proposal outcomes, attendance and venue utilization.</p></div><button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={14} aria-hidden="true"/> Refresh</button></header>
    <form noValidate className={ui.card+' grid grid-cols-[minmax(140px,200px)_minmax(140px,200px)_minmax(0,1fr)] items-end gap-3 px-[18px] py-4 max-[1000px]:grid-cols-2 max-[820px]:p-3.5'} onSubmit={apply}>
      <label className={ui.label}>From (IST)<input type="date" className={ui.input} value={draft.from} aria-invalid={!!filterError} aria-describedby={filterError?'analytics-range-error':undefined} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
      <label className={ui.label}>To (IST)<input type="date" className={ui.input} value={draft.to} aria-invalid={!!filterError} aria-describedby={filterError?'analytics-range-error':undefined} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
      <div className="flex flex-wrap gap-1.5 max-[1000px]:col-span-full"><button type="submit" className={ui.btn+' '+ui.btnPrimary}>Apply date range</button><button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={!draft.from} onClick={()=>preset(1)}>1 day</button><button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={!draft.from} onClick={()=>preset(7)}>7 days</button>{(appliedRange||draftDirtyFlag)&&<button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={useDefault}>Default range</button>}</div>
      <p className="col-span-full text-[11.5px] text-[#878a99]">Event dates in IST · up to 31 days. The default range starts at the earliest upcoming event.</p>
      {filterError&&<div id="analytics-range-error" role="alert" className={ui.error+' col-span-full'}>{filterError}</div>}
    </form>
    {loading&&<AnalyticsSkeleton/>}
    {error&&<div className={ui.error+' flex flex-wrap items-center gap-2'} role="alert"><span>{error.message}</span>{error.retryable&&<button className={ui.btn+' '+ui.btnSecondary} type="button" onClick={()=>setRevision(n=>n+1)}>Retry</button>}</div>}
    {data&&<>
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#878a99]"><BarChart3 size={14} className="text-[#2e3191]" aria-hidden="true"/> {dayText(data.range.from)}{data.range.to===data.range.from?'':' – '+dayText(data.range.to)} · {fmt(data.range.days)} day{data.range.days===1?'':'s'}{zone?' · '+zone:''}</div>
      <Metrics data={data}/>
      <div className="grid grid-cols-2 gap-4 max-[820px]:grid-cols-1"><ReviewStatus data={data}/><DailyAttendance data={data}/></div>
      <div className="grid grid-cols-2 gap-4 max-[820px]:grid-cols-1"><GroupList rows={data.by_club} id="analytics-clubs" title="Proposals by club / chapter" sub="Ordered by event count"/><GroupList rows={data.by_category} id="analytics-categories" title="Proposals by category" sub="As declared in submissions"/></div>
      <GroupList rows={data.by_type} id="analytics-types" title="Proposals by event type" sub="Hackathons, workshops, competitions and talks" typeLabel/>
      <VenueUse data={data}/>
    </>}
  </section>;
}
