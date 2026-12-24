'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {BarChart3,CalendarDays,CheckCircle2,ClipboardList,Clock3,MapPin,RefreshCw,UsersRound} from 'lucide-react';
import type {AdminApi,Status,EventType} from '@/lib/contracts';
import {statusLabels,typeLabels} from '@/lib/contracts';
import {errorMessage} from '@/lib/api';
import {dateLabel,todayIST} from '@/lib/time';
import {dateShift} from '@/lib/venueSchedule';
import {validAnalyticsRange,type AnalyticsGroup,type AnalyticsRange,type AnalyticsResult,type AnalyticsStatusCounts} from '@/lib/analytics';

const statusOrder:Status[]=['approved','pending','under_consideration','rejected'];
const fmt=(n:number)=>n.toLocaleString('en-IN',{maximumFractionDigits:1});
const hours=(n:number)=>fmt(n/60)+' h';
const proposals=(n:number)=>fmt(n)+' proposal'+(n===1?'':'s');
const pct=(n:number|null)=>n===null?'—':fmt(n)+'%';
const dayText=(d:string)=>dateLabel(d+'T12:00:00+05:30');
function StatusBar({counts,total}:{counts:AnalyticsStatusCounts;total:number}){
  return <div className="analytics-status-bar" aria-hidden="true">
    {statusOrder.filter(status=>counts[status]>0).map(status=><span key={status} className={'analytics-color-'+status} style={{width:(counts[status]/Math.max(total,1)*100)+'%'}}/>)}
  </div>
}
function GroupList({rows,id,title,sub,typeLabel=false}:{rows:AnalyticsGroup[];id:string;title:string;sub:string;typeLabel?:boolean}){
  const [expanded,setExpanded]=useState(false);
  const max=Math.max(...rows.map(row=>row.total),1),show=expanded?rows:rows.slice(0,8);
  return <section className="panel analytics-panel" aria-labelledby={id}>
    <header className="analytics-panel-heading"><div><h2 id={id}>{title}</h2><p>{sub}</p></div><span className="analytics-small-count">{fmt(rows.length)} groups</span></header>
    {!rows.length?<p className="analytics-empty">No proposals in this range.</p>:<div className="analytics-group-list">
      {show.map(row=><div key={row.label} className="analytics-group-row">
        <div className="analytics-group-title"><strong>{typeLabel?typeLabels[row.label as EventType]??row.label:row.label}</strong><span>{proposals(row.total)}</span></div>
        <div className="analytics-bar-track"><div className="analytics-bar-width" style={{width:row.total/max*100+'%'}}><StatusBar counts={row.statuses} total={row.total}/></div></div>
        <small>{fmt(row.statuses.approved)} approved{row.statuses.pending>0?' · '+fmt(row.statuses.pending)+' pending':''}{row.statuses.under_consideration>0?' · '+fmt(row.statuses.under_consideration)+' in review':''}{row.statuses.rejected>0?' · '+fmt(row.statuses.rejected)+' rejected':''} · {fmt(row.expected_attendance)} expected participants</small>
      </div>)}
      {rows.length>8&&<button type="button" className="button button-secondary" onClick={()=>setExpanded(x=>!x)}>{expanded?'Show fewer':'Show all '+fmt(rows.length)}</button>}
    </div>}
  </section>
}
function Metrics({data}:{data:AnalyticsResult}){
  const s=data.summary;
  return <div className="analytics-metrics" aria-label="Key analytics">
    <div className="analytics-metric"><ClipboardList size={21}/><small>Total proposals</small><strong>{fmt(s.total_proposals)}</strong><span>Across selected event dates</span></div>
    <div className="analytics-metric"><CheckCircle2 size={21}/><small>Approved events</small><strong>{fmt(s.statuses.approved)}</strong><span>{fmt(s.statuses.pending+s.statuses.under_consideration)} awaiting decision</span></div>
    <div className="analytics-metric"><UsersRound size={21}/><small>Expected attendance</small><strong>{fmt(s.expected_attendance)}</strong><span>Approved proposals, not registrations</span></div>
    <div className="analytics-metric"><MapPin size={21}/><small>Venue utilization</small><strong>{pct(s.utilization_percent)}</strong><span>{s.available_minutes?hours(s.utilized_minutes)+' of '+hours(s.available_minutes)+' configured':'No opening hours configured'}</span></div>
  </div>
}
function ReviewStatus({data}:{data:AnalyticsResult}){
  return <section className="panel analytics-panel" aria-labelledby="analytics-status-heading">
    <header className="analytics-panel-heading"><div><h2 id="analytics-status-heading">Review status</h2><p>Proposal outcomes in the selected range</p></div></header>
    <div className="analytics-review-total"><strong>{fmt(data.summary.total_proposals)}</strong><span>proposals</span></div>
    <StatusBar counts={data.summary.statuses} total={data.summary.total_proposals}/>
    <div className="analytics-status-list">{statusOrder.map(status=><div key={status}><i className={'analytics-color-'+status}/><span>{statusLabels[status]}</span><strong>{fmt(data.summary.statuses[status])}</strong></div>)}</div>
  </section>
}
function DailyAttendance({data}:{data:AnalyticsResult}){
  const max=Math.max(...data.by_day.map(day=>day.expected_attendance),1);
  return <section className="panel analytics-panel" aria-labelledby="analytics-daily-heading">
    <header className="analytics-panel-heading"><div><h2 id="analytics-daily-heading">Daily event activity</h2><p>Approved expected participants by event start date</p></div><CalendarDays size={20}/></header>
    <div className="analytics-daily-list">{data.by_day.map(day=><div key={day.date} className="analytics-day">
      <div><strong>{dayText(day.date)}</strong><small>{proposals(day.total)} · {fmt(day.statuses.approved)} approved</small></div>
      <div className="analytics-day-track"><span style={{width:(day.expected_attendance/max*100)+'%'}}/></div><strong className="analytics-day-count">{fmt(day.expected_attendance)}</strong>
    </div>)}</div>
    {!data.summary.expected_attendance&&<p className="analytics-empty">No approved expected attendance in this range.</p>}
  </section>
}
function VenueUse({data}:{data:AnalyticsResult}){
 return <section className="panel analytics-panel analytics-venue-use" aria-labelledby="analytics-venue-heading">
   <header className="analytics-panel-heading"><div><h2 id="analytics-venue-heading">Venue utilization</h2><p>Occupied time divided by explicitly configured opening hours</p></div><Clock3 size={20}/></header>
   <div className="analytics-venue-summary">
     <div><small>Active registered rooms</small><strong>{fmt(data.summary.registered_venues)}</strong></div>
     <div><small>Rooms with configured hours</small><strong>{fmt(data.summary.configured_venues)}</strong></div>
     <div><small>Booked time outside configured hours</small><strong>{hours(data.summary.outside_availability_minutes)}</strong></div>
   </div>
   {data.summary.venues_without_configured_hours_with_bookings>0&&<p className="analytics-caution">{fmt(data.summary.venues_without_configured_hours_with_bookings)} {data.summary.venues_without_configured_hours_with_bookings===1?'venue has':'venues have'} bookings but no configured hours. Their utilization is unknown, not 0%.</p>}
   {data.venues.length>0&&<p className="analytics-table-hint">Swipe horizontally to compare all venue metrics.</p>}
   {!data.venues.length?<p className="analytics-empty">No registered rooms or approved venue bookings in this range.</p>:<div className="analytics-table-wrap" tabIndex={0} role="region" aria-label="Venue utilization table">
    <table className="analytics-table"><thead><tr><th scope="col">Venue</th><th scope="col">Bookings</th><th scope="col">Booked / opening hours</th><th scope="col">Utilization</th><th scope="col">Outside hours / overlap</th></tr></thead>
    <tbody>{data.venues.map(v=><tr key={v.venue_id??v.name}><th scope="row"><strong>{v.name}</strong><small>{v.capacity===null?'Unregistered':fmt(v.capacity)+' seats'+(v.building?' · '+v.building:'')}{v.active===false?' · Archived':''}</small></th>
      <td>{fmt(v.approved_bookings)}<small>{fmt(v.expected_attendance)} expected</small></td>
      <td>{hours(v.booked_minutes)} / {v.available_minutes?hours(v.available_minutes):'—'}</td>
      <td>{v.utilization_percent===null?<span className="muted">No hours configured</span>:<div className="analytics-util-cell"><span className="analytics-util-track" aria-hidden="true"><i style={{width:v.utilization_percent+'%'}}/></span><strong>{pct(v.utilization_percent)}</strong></div>}</td>
      <td>{hours(v.outside_availability_minutes)}<small>{hours(v.overlap_excess_minutes)} overlap excess</small></td>
    </tr>)}</tbody></table></div>}
   <p className="analytics-footnote">Overlapping bookings are counted once in utilization. Overnight bookings are clipped to the selected date range. Overlap excess is duplicated booking time; attendance counts each approved event starting in the range once.</p>
 </section>
}
export function AnalyticsTab({api,refresh}:{api:AdminApi;refresh:number}){
  const [range,setRange]=useState<AnalyticsRange|null>(null);
  const [draft,setDraft]=useState<AnalyticsRange>(()=>({from:todayIST(),to:todayIST()}));
  const [data,setData]=useState<AnalyticsResult|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[filterError,setFilterError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError('');setData(null);
    if(!api.analytics){setLoading(false);setError('Analytics service is unavailable.');return}
    api.analytics(range??undefined,controller.signal).then(next=>{
      if(controller.signal.aborted)return;
      setData(next);setDraft({from:next.range.from,to:next.range.to});
    }).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return()=>controller.abort();
  },[api,range,revision,refresh]);
  function apply(event:FormEvent){event.preventDefault();if(!validAnalyticsRange(draft)){setFilterError('Choose an inclusive range of 1–31 days.');return}setFilterError('');setRange({...draft})}
  function preset(days:number){const next={from:draft.from,to:dateShift(draft.from,days-1)};if(!validAnalyticsRange(next))return;setDraft(next);setFilterError('');setRange(next)}
  return <section className="analytics-workspace" aria-labelledby="analytics-title">
    <header className="page-heading"><div><p className="eyebrow">EVENT INTELLIGENCE</p><h1 id="analytics-title">Analytics</h1><p>Track proposal activity, expected participation and how campus venues are used.</p></div><button type="button" className="button button-secondary" disabled={loading} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={17}/> Refresh</button></header>
    <form className="panel analytics-filter" onSubmit={apply}>
      <label>From (IST)<input type="date" value={draft.from} disabled={loading} onChange={e=>setDraft(old=>({...old,from:e.target.value}))} required/></label>
      <label>To (IST)<input type="date" value={draft.to} disabled={loading} onChange={e=>setDraft(old=>({...old,to:e.target.value}))} required/></label>
      <div className="analytics-filter-actions"><button type="submit" className="button button-primary" disabled={loading}>Apply date range</button><button type="button" className="button button-secondary" disabled={loading||!draft.from} onClick={()=>preset(1)}>1 day</button><button type="button" className="button button-secondary" disabled={loading||!draft.from} onClick={()=>preset(7)}>7 days</button></div>
      <p>Event dates, not submission dates. Up to 31 days per report.</p>
      {filterError&&<div role="alert" className="error-state">{filterError}</div>}
    </form>
    {loading&&<div className="panel analytics-empty" role="status">Loading live analytics…</div>}
    {error&&<div className="error-state" role="alert">{error} <button className="button button-secondary" type="button" onClick={()=>setRevision(n=>n+1)}>Retry</button></div>}
    {data&&<>
      <div className="analytics-range-label"><BarChart3 size={17}/> {dayText(data.range.from)}{data.range.to===data.range.from?'':' – '+dayText(data.range.to)} · {fmt(data.range.days)} day{data.range.days===1?'':'s'} · IST</div>
      <Metrics data={data}/>
      <div className="analytics-two-up"><ReviewStatus data={data}/><DailyAttendance data={data}/></div>
      <div className="analytics-two-up"><GroupList rows={data.by_club} id="analytics-clubs" title="Proposals by club / chapter" sub="Ordered by submitted event count"/><GroupList rows={data.by_category} id="analytics-categories" title="Proposals by category" sub="As declared in submitted proposals"/></div>
      <GroupList rows={data.by_type} id="analytics-types" title="Proposals by event type" sub="Hackathons, workshops, competitions and talks" typeLabel/>
      <VenueUse data={data}/>
    </>}
  </section>
}
