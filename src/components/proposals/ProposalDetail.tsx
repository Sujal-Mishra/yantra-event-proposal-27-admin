'use client';
import {SchedulingSuggestions} from '@/components/proposals/SchedulingSuggestions';
import type {ScheduleSuggestion} from '@/lib/schedulingSuggestions';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, Check, ChevronDown, Download, ImageOff } from 'lucide-react';
import { ApiError, errorMessage, isAbortError, venueClashes } from '@/lib/api';
import { statusLabels, typeLabels, type AdminApi, type Audit, type Conflict, type LogisticsUpdate, type Proposal, type ProposalDocument, type Status, type StatusUpdate } from '@/lib/contracts';
import { dateLabel, inputToIso, istInput, money, timeLabel } from '@/lib/time';
import { ui, statusBadge } from '@/lib/ui';
import { DetailSkeleton, Skeleton, SkeletonRows } from '@/components/Skeleton';

type Props = { api: AdminApi; id: string; onBack: () => void; onChanged: () => void; onGuardChange:(value:{dirty:boolean;busy:boolean})=>void; backLabel:string };
type Mutation = { kind: 'decision'; body: StatusUpdate } | { kind: 'logistics'; body: LogisticsUpdate } | { kind: 'featured'; rank: number | null };
type ConflictState = { pending: Extract<Mutation, {kind:'decision' | 'logistics'}>; clashes: Conflict[] };
const statuses: Status[] = ['pending','under_consideration','approved','rejected'];
const actionLabels: Record<string,string> = {
  created: 'Proposal submitted', updated: 'Proposal updated', logo_changed: 'Logo changed',
  document_changed: 'Attachment changed', featured_changed: 'Featured rank changed',
  status_changed: 'Review decision changed', logistics_changed: 'Logistics updated',
};
function changedSnapshot(from:unknown,to:unknown){
  if(!from||!to||typeof from!=='object'||typeof to!=='object'||Array.isArray(from)||Array.isArray(to))return {from,to};
  const before=from as Record<string,unknown>,after=to as Record<string,unknown>;
  const keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));
  return {from:Object.fromEntries(keys.map(key=>[key,before[key]])),to:Object.fromEntries(keys.map(key=>[key,after[key]]))};
}
function kindText(value:unknown){return value==='budget'?'Budget document':value==='event_description'?'Event description':displayValue(value);}
const detailLabels: Record<string,string> = {
  competition_structure: 'Competition structure', competition_rules: 'Competition rules', judgement_criteria: 'Judging criteria',
  faqs: 'Frequently asked questions', team_size: 'Team size', workshop_outcome: 'Workshop outcome',
  workshop_type: 'Workshop type', speaker_name: 'Speaker name',
};
function label(key:string) { return detailLabels[key] ?? key.replace(/[_-]/g,' ').replace(/^./,c=>c.toUpperCase()); }
function displayMoment(value:string) { return dateLabel(value) + ', ' + timeLabel(value) + ' IST'; }
function statusText(value:unknown) { return typeof value==='string' && Object.prototype.hasOwnProperty.call(statusLabels,value) ? statusLabels[value as Status] : null; }
function displayValue(value:unknown):ReactNode {
  if(value === null || value === undefined || value === '') return <span className="text-[#878a99]">Not provided</span>;
  if(typeof value === 'boolean') return value?'Yes':'No';
  if(typeof value === 'string' || typeof value === 'number') return String(value);
  if(Array.isArray(value)) return value.length ? <ul className="m-0 whitespace-pre-wrap pl-4 text-[13px] leading-relaxed text-[#495057]">{value.map((v,i)=><li key={i}>{displayValue(v)}</li>)}</ul> : <span className="text-[#878a99]">Not provided</span>;
  if(typeof value === 'object') return <dl className="m-0 grid gap-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#495057]">{Object.entries(value).map(([key,v])=><div key={key}><dt className="text-[11.5px] text-[#878a99]">{label(key)}</dt><dd className="m-0">{displayValue(v)}</dd></div>)}</dl>;
  return String(value);
}
function Field({name,children}:{name:string; children:ReactNode}) {
  return <div className="min-w-0 [overflow-wrap:anywhere]"><dt className="mb-0.5 text-[11.5px] font-medium leading-snug text-[#878a99]">{name}</dt><dd className="m-0 whitespace-pre-wrap text-[13px] leading-relaxed text-[#495057] [overflow-wrap:anywhere]">{children}</dd></div>;
}
const detailSection = 'rounded bg-white p-5 shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:p-4';
const detailGrid = 'mt-3 grid grid-cols-2 gap-x-[18px] gap-y-3.5 max-[820px]:gap-3 max-[540px]:grid-cols-1';
const panelHead = 'flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ebec] pb-3 mb-4';

function Logo({api,proposal,revision}:{api:AdminApi;proposal:Proposal;revision:number}) {
  const [url,setUrl]=useState<string|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    let localUrl:string|null=null;
    setUrl(null);setFailed(false);
    if(proposal.logo_url)api.logo(proposal.id,controller.signal).then(blob=>{
      if(controller.signal.aborted)return;
      localUrl=URL.createObjectURL(blob);
      setUrl(localUrl);
    }).catch(err=>{if(!controller.signal.aborted&&!isAbortError(err))setFailed(true);});
    return ()=>{controller.abort();if(localUrl)URL.revokeObjectURL(localUrl);};
  },[api,proposal.id,proposal.logo_url,proposal.updated_at,revision]);
  const logoLabel=proposal.logo_url&&failed?'Logo unavailable':'No logo submitted';
  let content:ReactNode;
  if(url&&!failed)content=<img className="h-full w-full object-contain" src={url} alt={proposal.event_title+' logo'} onError={()=>setFailed(true)}/>;
  else if(proposal.logo_url&&!failed)content=<Skeleton className="h-full w-full rounded"/>;
  else content=<span title={logoLabel} aria-label={logoLabel}><ImageOff size={24}/></span>;
  return <div className="proposal-logo grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded border border-[#e9ebec] bg-[#f3f6f9] p-2 text-[#2e3191] max-[540px]:h-[54px] max-[540px]:w-[54px]">
    {content}
  </div>;
}
function StatusBadge({status}:{status:Status}) { return <span className={'status-badge inline-flex items-center rounded px-2 py-1 text-[11px] font-medium leading-tight whitespace-nowrap '+(statusBadge[status]||'bg-[#f3f6f9] text-[#495057]')}>{statusLabels[status]}</span>; }
function HistoryValue({value}:{value:unknown}) {
  if(!value||typeof value!=='object'||Array.isArray(value))return <>{displayValue(value)}</>;
  const entries=Object.entries(value);
  if(!entries.length)return <span className="text-[#878a99]">No previous value</span>;
  return <dl className="history-changes m-0 grid gap-1 border-0 bg-transparent p-0 text-[11.5px] [overflow-wrap:anywhere]">
    {entries.map(([key,val])=><div key={key}><dt className="text-[11px] font-medium text-[#878a99]">{label(key)}</dt><dd className="m-0 mb-1.5 text-[#495057]">{key==='status'?statusText(val)??displayValue(val):key==='featured_rank'&&val===null?<span className="text-[#878a99]">Not featured</span>:key==='kind'?kindText(val):key==='sha256'&&typeof val==='string'?<code title={val}>{val.slice(0,12)}…</code>:key==='preferred_venue'&&typeof val==='string'?val.trim()||'Unassigned venue':key.endsWith('_at')&&typeof val==='string'?displayMoment(val):displayValue(val)}</dd></div>)}
  </dl>;
}
function AuditHistory({api,id,revision}:{api:AdminApi;id:string;revision:number}) {
  const [items,setItems]=useState<Audit[]|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setItems(null);setError(null);
    api.history(id,controller.signal).then(result=>{
      if(!controller.signal.aborted)setItems([...result].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id.localeCompare(a.id)));
    }).catch(err=>{if(!controller.signal.aborted&&!isAbortError(err))setError(errorMessage(err));});
    return ()=>controller.abort();
  },[api,id,revision,attempt]);
  return <section className={detailSection} aria-labelledby="audit-heading">
    <header className={panelHead}><h2 id="audit-heading" className={ui.panelTitle}>Audit history</h2></header>
    {error?<div className={ui.error+' flex flex-wrap items-center gap-2'} role="alert">{error} <button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={()=>setAttempt(n=>n+1)}>Retry history</button></div>:
      !items?<SkeletonRows rows={3} label="Loading activity"/>:
      items.length===0?<p className="text-[12.5px] text-[#878a99]">No recorded activity yet.</p>:
      <ol className="m-0 grid list-none p-0">{items.map(item=>{const snapshot=item.action==='updated'?changedSnapshot(item.from_value,item.to_value):{from:item.from_value,to:item.to_value};return <li className="history-item border-b border-[#e9ebec] py-3 text-[12.5px] leading-normal [overflow-wrap:anywhere] last:border-0 last:pb-0" key={item.id}>
        <strong className="font-medium text-[#495057]">{actionLabels[item.action]??label(item.action)}</strong>
        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#878a99]"><span>{item.actor_email}</span><time dateTime={item.created_at}>{displayMoment(item.created_at)}</time></div>
        <details className="mt-1.5"><summary className="cursor-pointer text-[11.5px] font-medium text-[#2e3191]">View change details <ChevronDown size={13} className="inline"/></summary>
          <div className="history-changes mt-2 grid grid-cols-2 gap-3 rounded border border-[#e9ebec] bg-[#f9fbfc] p-2.5 max-[540px]:grid-cols-1"><div><h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#878a99]">Before</h4><HistoryValue value={snapshot.from}/></div><div><h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#878a99]">After</h4><HistoryValue value={snapshot.to}/></div></div>
        </details>
      </li>})}</ol>}
  </section>;
}
function Attachments({api,id,revision}:{api:AdminApi;id:string;revision:number}) {
  const [documents,setDocuments]=useState<ProposalDocument[]|null>(null);
  const [error,setError]=useState('');
  const [downloadError,setDownloadError]=useState<{text:string;item:ProposalDocument}|null>(null);
  const [retry,setRetry]=useState(0);
  const [downloading,setDownloading]=useState<string|null>(null);
  const downloadController=useRef<AbortController|null>(null);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    const controller=new AbortController();
    setDocuments(null);setError('');setDownloadError(null);
    api.documents(id,controller.signal).then(items=>{if(!controller.signal.aborted)setDocuments(items);}).catch(err=>{if(!controller.signal.aborted&&!isAbortError(err))setError(errorMessage(err));});
    return()=>{controller.abort();};
  },[api,id,retry,revision]);
  useEffect(()=>()=>{downloadController.current?.abort();},[id]);
  async function download(item:ProposalDocument){
    if(downloadController.current)return;
    const controller=new AbortController();downloadController.current=controller;setDownloading(item.kind);setDownloadError(null);
    try{
      const blob=await api.document(id,item.kind,controller.signal);
      if(controller.signal.aborted)return;
      const link=document.createElement('a'),url=URL.createObjectURL(blob);
      link.href=url;link.download=item.file_name.replace(/[\\/\x00-\x1f]/g,'_')||'attachment';document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(err){if(!controller.signal.aborted&&!isAbortError(err))setDownloadError({text:errorMessage(err),item});}
    finally{downloadController.current=null;if(mounted.current)setDownloading(null);}
  }
  return <section className={detailSection} aria-labelledby="attachments-title">
    <header className={panelHead}><h2 id="attachments-title" className={ui.panelTitle}>Attachments</h2></header>
    {error&&<div role="alert" className={ui.error+' flex flex-wrap items-center gap-2'}>{error} <button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={()=>setRetry(x=>x+1)}>Retry attachments</button></div>}
    {downloadError&&<div role="alert" className={ui.error+' flex flex-wrap items-center gap-2'}>{downloadError.text} <button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={downloading!==null} onClick={()=>void download(downloadError.item)}>Retry download</button></div>}
    {!documents&&!error&&<div className="grid gap-2" role="status" aria-label="Loading attachments"><span className="sr-only">Loading attachments…</span>{Array.from({length:2},(_,i)=><div key={i} className="flex items-center justify-between gap-2.5 rounded border border-[#e9ebec] bg-[#f9fbfc] px-3 py-2.5"><div className="grid flex-1 gap-1.5"><Skeleton className="h-3 w-28"/><Skeleton className="h-2.5 w-36"/></div><Skeleton className="h-7 w-24 rounded"/></div>)}</div>}
    {documents?.length===0&&<p className="text-[12.5px] text-[#878a99]">No attachments submitted.</p>}
    {documents&&documents.length>0&&<ul className="m-0 grid list-none gap-2 p-0">{documents.map(item=><li key={item.kind} className="flex items-center justify-between gap-2.5 rounded border border-[#e9ebec] bg-[#f9fbfc] px-3 py-2.5 max-[540px]:flex-col max-[540px]:items-stretch">
      <div className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]"><strong className="text-[12.5px] font-medium text-[#495057]">{item.kind==='budget'?'Budget document':'Event description'}</strong><span className="text-[11.5px] text-[#878a99]">{item.file_name}</span></div>
      <button type="button" className={ui.btn+' '+ui.btnSecondary+' min-h-[30px] text-[12px] max-[540px]:w-full'} disabled={downloading!==null} onClick={()=>void download(item)}><Download size={15}/>{downloading===item.kind?'Downloading…':'Download'}</button>
    </li>)}</ul>}
  </section>;
}
function SubmittedFields({proposal}:{proposal:Proposal}) {
  const eligible=[proposal.eligibility_first_year?'1st year':null,proposal.eligibility_second_year?'2nd year':null,proposal.eligibility_third_year?'3rd year':null,proposal.eligibility_fourth_year?'4th year':null].filter(Boolean);
  const details=proposal.details&&typeof proposal.details==='object'&&!Array.isArray(proposal.details)?Object.entries(proposal.details):[];
  return <>
    <section className={detailSection}>
      <header className={panelHead}><h2 className={ui.panelTitle}>Event overview</h2></header>
      <p className="mb-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#495057] [overflow-wrap:anywhere]">{proposal.description||'No description provided.'}</p>
      <dl className={detailGrid}>
        <Field name="Event type">{typeLabels[proposal.type]??proposal.type}</Field>
        <Field name="Organizing club / chapter">{displayValue(proposal.cc_name)}</Field>
        <Field name="Collaborating organization">{displayValue(proposal.collaborating_cc)}</Field>
        {!!proposal.event_category&&<Field name="Category">{displayValue(proposal.event_category)}</Field>}
        {!!proposal.event_subcategory&&<Field name="Subcategory">{displayValue(proposal.event_subcategory)}</Field>}
        {!!proposal.tagline&&<Field name="Tagline">{displayValue(proposal.tagline)}</Field>}
        {!!proposal.chief_guest_judge_details&&<Field name="Chief guests / judges">{displayValue(proposal.chief_guest_judge_details)}</Field>}
        {proposal.previously_organized!=null&&<Field name="Previously organized">{displayValue(proposal.previously_organized)}</Field>}
        <Field name="Eligible years">{eligible.length?eligible.join(', '):'Not specified'}</Field>
      </dl>
      <h3 className="mb-1 mt-[18px] border-t border-[#e9ebec] pt-3.5 text-[13.5px] font-medium text-[#495057]">Event-specific information</h3>
      {details.length?<dl className={detailGrid+' mt-0'}>{details.map(([key,value])=><Field key={key} name={label(key)}>{displayValue(value)}</Field>)}</dl>:<p className="text-[12.5px] text-[#878a99]">No additional event details submitted.</p>}
    </section>
    <section className={detailSection}>
      <header className={panelHead}><h2 className={ui.panelTitle}>Schedule &amp; resources</h2><span className="text-[11.5px] text-[#878a99]">Times in IST</span></header>
      <dl className={detailGrid}>
        <Field name="Preferred venue">{displayValue(proposal.preferred_venue)}</Field>
        <Field name="Expected capacity">{displayValue(proposal.expected_capacity)}</Field>
        <Field name="Start">{displayMoment(proposal.start_at)}</Field>
        <Field name="End">{displayMoment(proposal.end_at)}</Field>
        <Field name="Duration">{proposal.duration_minutes} minutes</Field>
        <Field name="Overnight">{proposal.is_overnight?'Yes':'No'}</Field>
        <Field name="Expected sponsorship">{money(proposal.expected_sponsorship)}</Field>
        <Field name="Expected prize money">{money(proposal.expected_prize_money)}</Field>
        {!!proposal.registration_type&&<Field name="Registration">{proposal.registration_type==='paid'?'Paid':'Free'}</Field>}
        {proposal.registration_fee!=null&&<Field name="Fee before GST">{money(proposal.registration_fee)}</Field>}
        {proposal.gst_percent!=null&&<Field name="GST">{proposal.gst_percent}%</Field>}
        {!!proposal.fee_calculation_method&&<Field name="Fee basis">{proposal.fee_calculation_method==='per_team'?'Per team':'Per individual'}</Field>}
        {!!proposal.event_format&&<Field name="Format">{proposal.event_format==='team'?'Team':'Individual'}</Field>}
        {proposal.min_team_members!=null&&proposal.max_team_members!=null&&<Field name="Team size">{proposal.min_team_members}–{proposal.max_team_members} members</Field>}
        {!!proposal.event_open_for&&<Field name="Open to">{label(proposal.event_open_for)}</Field>}
      </dl>
    </section>
    <section className={detailSection}>
      <header className={panelHead}><h2 className={ui.panelTitle}>Organizer &amp; submission</h2></header>
      <dl className={detailGrid}>
        <Field name="Point of contact">{displayValue(proposal.poc_name)}</Field>
        <Field name="Registration number">{displayValue(proposal.poc_registration_number)}</Field>
        <Field name="Contact number">{displayValue(proposal.poc_contact)}</Field>
        {!!proposal.requester_whatsapp&&<Field name="Requester WhatsApp">{displayValue(proposal.requester_whatsapp)}</Field>}
        <Field name="Submitted by">{displayValue(proposal.submitted_by_email)}</Field>
        <Field name="Submitted on">{displayMoment(proposal.created_at)}</Field>
        <Field name="Last updated">{displayMoment(proposal.updated_at)}</Field>
      </dl>
    </section>
  </>;
}
function ConflictBox({state,confirmed,setConfirmed,onCancel,onOverride,busy}:{state:ConflictState;confirmed:boolean;setConfirmed:(value:boolean)=>void;onCancel:()=>void;onOverride:()=>void;busy:boolean}) {
  return <div className="conflict-box rounded border border-[#fce3b7] bg-[#fef4e4] p-3 text-[12.5px] leading-normal text-[#b58535]" role="alert">
    <h3 className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-medium text-[#9f7428]"><AlertTriangle size={17}/> Venue conflict detected</h3>
    <p>Another approved event uses this venue at the same time.</p>
    <ul className="my-2 grid list-disc gap-1 pl-4 text-[12px]">{state.clashes.map(clash=><li key={clash.id}><strong className="block font-medium">{clash.event_title}</strong><span>{displayMoment(clash.start_at)} to {displayMoment(clash.end_at)}</span></li>)}</ul>
    <label className="mt-3 flex items-start gap-2 text-[12px] leading-normal"><input type="checkbox" className="mt-0.5 shrink-0" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this venue conflict override.</label>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className={ui.btn+' '+ui.btnSecondary+' flex-1'} disabled={busy} onClick={onCancel}>Cancel override</button>
      <button type="button" className={ui.btn+' '+ui.btnDanger+' flex-1'} disabled={busy||!confirmed} onClick={onOverride}>{busy?'Saving...':state.pending.kind==='decision'?'Override and approve':'Override and save logistics'}</button>
    </div>
  </div>;
}
function LoadedDetail({api,proposal:initial,onBack,onChanged,onGuardChange,backLabel}:{api:AdminApi;proposal:Proposal;onBack:()=>void;onChanged:()=>void;onGuardChange:Props["onGuardChange"];backLabel:string}) {
  const [proposal,setProposal]=useState(initial);
  const [decision,setDecision]=useState<Status>(initial.status);
  const [note,setNote]=useState(initial.admin_note??'');
  const [venue,setVenue]=useState(initial.preferred_venue);
  const [knownVenues,setKnownVenues]=useState<Array<{name:string;capacity:number}>>([]);
  const [chosenSuggestion,setChosenSuggestion]=useState<ScheduleSuggestion|null>(null);
  useEffect(()=>{
    if(!api.venues)return;
    const controller=new AbortController();
    api.venues(undefined,controller.signal).then(result=>{
      if(!controller.signal.aborted)setKnownVenues(result.venues.filter(v=>v.active).map(v=>({name:v.name,capacity:v.capacity})));
    }).catch(err=>{if(!controller.signal.aborted&&!isAbortError(err))setKnownVenues([]);});
    return()=>controller.abort();
  },[api]);
  const [start,setStart]=useState(istInput(initial.start_at));
  const [end,setEnd]=useState(istInput(initial.end_at));
  const [rank,setRank]=useState(initial.featured_rank===null?'':String(initial.featured_rank));
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState<Mutation['kind']|null>(null);
  const lock=useRef(false);
  const mounted=useRef(true);
  const [notice,setNotice]=useState<{kind:Mutation['kind'];text:string}|null>(null);
  const [failure,setFailure]=useState<{kind:Mutation['kind'];text:string}|null>(null);
  const [conflict,setConflict]=useState<ConflictState|null>(null);
  const [confirmed,setConfirmed]=useState(false);
  const dirtyRef=useRef(false),busyRef=useRef(false),refreshId=useRef(0);
  const refreshClean=useRef<()=>void>(()=>{});
  refreshClean.current=()=>{
    if(lock.current||busyRef.current||dirtyRef.current)return;
    const id=++refreshId.current;
    void api.proposal(proposal.id).then(latest=>{
      if(!mounted.current||id!==refreshId.current||lock.current||busyRef.current||dirtyRef.current||latest.updated_at===proposal.updated_at)return;
      const changedDecision=latest.status!==proposal.status||latest.admin_note!==proposal.admin_note;
      const changedLogistics=latest.preferred_venue!==proposal.preferred_venue||Date.parse(latest.start_at)!==Date.parse(proposal.start_at)||Date.parse(latest.end_at)!==Date.parse(proposal.end_at);
      const changedRank=latest.featured_rank!==proposal.featured_rank;
      const kind:Mutation['kind']=changedDecision?'decision':changedLogistics?'logistics':changedRank?'featured':'decision';
      setProposal(latest);setDecision(latest.status);setNote(latest.admin_note??'');setVenue(latest.preferred_venue);
      setStart(istInput(latest.start_at));setEnd(istInput(latest.end_at));setChosenSuggestion(null);
      setRank(latest.featured_rank===null?'':String(latest.featured_rank));setRevision(n=>n+1);
      onChanged();setNotice({kind,text:'Latest proposal values reloaded.'});
    }).catch(()=>{});
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    const onFocus=()=>refreshClean.current();
    const onVisibility=()=>{if(document.visibilityState==='visible')refreshClean.current();};
    window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisibility);
    return()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisibility);};
  },[]);
  function resetConflict(){setConflict(null);setConfirmed(false);}
  function resetMessage(){setNotice(null);setFailure(null);resetConflict();}
  async function reloadAfterConflict(kind:Mutation['kind'],message:string){
    refreshId.current++;
    const wasDecisionDirty=decisionDirty,wasLogisticsDirty=logisticsDirty,wasRankDirty=rankDirty;
    const latest=await api.proposal(proposal.id).catch(()=>null);
    if(!mounted.current)return;
    resetConflict();
    if(!latest){setFailure({kind,text:message});return;}
    if(latest.updated_at===proposal.updated_at){
      setFailure({kind,text:'Another change was saved at the same time. Please retry.'});
      return;
    }
    setProposal(latest);
    if(kind==='decision'||!wasDecisionDirty){setDecision(latest.status);setNote(latest.admin_note??'');}
    if(kind==='logistics'||!wasLogisticsDirty){setVenue(latest.preferred_venue);setStart(istInput(latest.start_at));setEnd(istInput(latest.end_at));setChosenSuggestion(null);}
    if(kind==='featured'||!wasRankDirty)setRank(latest.featured_rank===null?'':String(latest.featured_rank));
    setRevision(n=>n+1);onChanged();
    setFailure({kind,text:message+' The latest values were reloaded; review them before saving again.'});
  }
  const decisionDirty=proposal.status!==decision||(proposal.admin_note??'')!==note.trim();
  const logisticsDirty=proposal.preferred_venue.trim()!==venue.trim()||istInput(proposal.start_at)!==start||istInput(proposal.end_at)!==end||
    (chosenSuggestion!==null&&((start===istInput(chosenSuggestion.start_at)&&Date.parse(chosenSuggestion.start_at)!==Date.parse(proposal.start_at))||(end===istInput(chosenSuggestion.end_at)&&Date.parse(chosenSuggestion.end_at)!==Date.parse(proposal.end_at))));
  function selectSuggestion(suggestion:ScheduleSuggestion){
    if(lock.current)return;
    setChosenSuggestion(suggestion);setVenue(suggestion.venue_name);
    setStart(istInput(suggestion.start_at));setEnd(istInput(suggestion.end_at));resetMessage();
  }
  const rankDirty=rank.trim()!==(proposal.featured_rank===null?'':String(proposal.featured_rank));
  dirtyRef.current=decisionDirty||logisticsDirty||rankDirty;busyRef.current=!!busy;
  useEffect(()=>{onGuardChange({dirty:decisionDirty||logisticsDirty||rankDirty,busy:!!busy});return()=>onGuardChange({dirty:false,busy:false});},[decisionDirty,logisticsDirty,rankDirty,busy,onGuardChange]);
  async function mutate(action:Mutation,force=false){
    if(lock.current)return;
    if(force&&action.kind==='featured')return;
    lock.current=true;refreshId.current++;
    const wasDecisionDirty=decisionDirty,wasLogisticsDirty=logisticsDirty,wasRankDirty=rankDirty;
    setBusy(action.kind);setFailure(null);setNotice(null);
    if(!force)resetConflict();
    try {
      let updated:Proposal;
      if(action.kind==='decision')updated=await api.status(proposal.id,force?{...action.body,force:true}:action.body);
      else if(action.kind==='logistics')updated=await api.logistics(proposal.id,force?{...action.body,force:true}:action.body);
      else updated=await api.featured(proposal.id,action.rank);
      if(!mounted.current){onChanged();return;}
      setProposal(updated);
      if(action.kind==='decision'||!wasDecisionDirty){setDecision(updated.status);setNote(updated.admin_note??'');}
      if(action.kind==='logistics'||!wasLogisticsDirty){setChosenSuggestion(null);setVenue(updated.preferred_venue);setStart(istInput(updated.start_at));setEnd(istInput(updated.end_at));}
      if(action.kind==='featured'||!wasRankDirty)setRank(updated.featured_rank===null?'':String(updated.featured_rank));
      resetConflict();
      setRevision(n=>n+1);
      setNotice({kind:action.kind,text:action.kind==='decision'?'Review decision saved.':action.kind==='logistics'?'Event logistics updated.':'Featured rank updated.'});
      onChanged();
    } catch(err) {
      if(!mounted.current||isAbortError(err))return;
      const clashes=venueClashes(err);
      if(action.kind!=='featured'&&clashes.length>0&&((action.kind==='decision'&&action.body.status==='approved')||action.kind==='logistics')){
        setConflict({pending:action,clashes});setConfirmed(false);
      }else if(err instanceof ApiError&&((err.code==='BOOKING_STALE'&&action.kind==='logistics')||err.code==='WRITE_CONFLICT')){
        await reloadAfterConflict(action.kind,err.code==='WRITE_CONFLICT'?'This proposal changed after you opened it.':errorMessage(err));
      }else{
        resetConflict();
        setFailure({kind:action.kind,text:errorMessage(err)});
      }
    } finally {
      lock.current=false;if(mounted.current)setBusy(null);
    }
  }
  function submitDecision(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!decisionDirty)return;
    if(decision==='approved'&&logisticsDirty){setFailure({kind:'decision',text:'Save your logistics changes before approving this proposal.'});return;}
    if(decision==='rejected'&&!note.trim()){setFailure({kind:'decision',text:'Enter a reviewer note before requesting changes.'});return;}
    if(note.trim().length>4000){setFailure({kind:'decision',text:'Reviewer note must be at most 4000 characters.'});return;}
    void mutate({kind:'decision',body:{status:decision,...(note.trim()?{admin_note:note.trim()}:{}),expected_updated_at:proposal.updated_at}});
  }
  function submitLogistics(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!logisticsDirty)return;
    resetMessage();
    try{
      if(!venue.trim())throw new Error('Enter a venue.');
      const startAt=chosenSuggestion&&start===istInput(chosenSuggestion.start_at)?chosenSuggestion.start_at:start===istInput(proposal.start_at)?proposal.start_at:inputToIso(start);
      const endAt=chosenSuggestion&&end===istInput(chosenSuggestion.end_at)?chosenSuggestion.end_at:end===istInput(proposal.end_at)?proposal.end_at:inputToIso(end);
      if(venue.trim().length>1000)throw new Error('Venue must be at most 1000 characters.');
      if(Date.parse(startAt)>=Date.parse(endAt))throw new Error('The end time must be after the start time.');
      if(Date.parse(endAt)-Date.parse(startAt)<60000)throw new Error('The event must last at least one minute.');
      void mutate({kind:'logistics',body:{preferred_venue:venue.trim(),start_at:startAt,end_at:endAt,expected:{preferred_venue:proposal.preferred_venue,start_at:proposal.start_at,end_at:proposal.end_at,expected_capacity:proposal.expected_capacity}}});
    }catch(err){setFailure({kind:'logistics',text:err instanceof Error?err.message:'Enter valid logistics.'});}
  }
  function submitRank(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!rankDirty)return;
    const value=rank.trim();
    if(value&&(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)>2147483647)){
      setFailure({kind:'featured',text:'Enter a nonnegative whole number or leave blank to clear the rank.'});return;
    }
    void mutate({kind:'featured',rank:value?Number(value):null});
  }
  function feedback(kind:Mutation['kind']){
    return <>
      {failure?.kind===kind&&<div className={ui.error} role="alert">{failure.text}</div>}
      {notice?.kind===kind&&<div className={ui.banner} role="status"><Check size={16}/> {notice.text}</div>}
      {conflict?.pending.kind===kind&&<ConflictBox state={conflict} confirmed={confirmed} setConfirmed={setConfirmed} onCancel={resetConflict} onOverride={()=>{if(confirmed)void mutate(conflict.pending,true);}} busy={Boolean(busy)}/>}
    </>;
  }
  const controlsDisabled=Boolean(busy);
  const controlSection='rounded bg-white p-5 shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:p-4';
  return <article className="proposal-detail">
    <button className={ui.btn+' '+ui.btnGhost+' mb-2 min-h-[30px] px-0 text-[12.5px] text-[#2e3191] hover:bg-transparent hover:text-[#2e3191]'} type="button" onClick={onBack} disabled={controlsDisabled}><ArrowLeft size={16}/> {backLabel}</button>
    <header className="page-heading detail-header mb-4 flex flex-wrap items-center justify-start gap-3.5">
      <Logo api={api} proposal={proposal} revision={revision}/>
      <div className="min-w-0 flex-1 basis-60"><h1 className="text-[20px] font-medium tracking-[-0.01em] leading-tight text-[#495057]">{proposal.event_title}</h1><p className="mt-1 text-[12.5px] text-[#878a99]">{proposal.cc_name} · {typeLabels[proposal.type]??proposal.type}</p></div>
      <StatusBadge status={proposal.status}/>
    </header>
    <div className="review-summary mb-4 grid grid-cols-3 overflow-hidden rounded bg-white shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:grid-cols-1" aria-label="Proposal at a glance">
      <div className="grid min-w-0 gap-0.5 border-r border-[#e9ebec] px-[18px] py-3 [overflow-wrap:anywhere] max-[820px]:border-b max-[820px]:border-r-0 max-[820px]:px-3.5 max-[820px]:py-2.5"><span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#878a99]">Venue</span><strong className="text-[13px] font-medium text-[#495057]">{proposal.preferred_venue||'Not specified'}</strong></div>
      <div className="grid min-w-0 gap-0.5 border-r border-[#e9ebec] px-[18px] py-3 [overflow-wrap:anywhere] max-[820px]:border-b max-[820px]:border-r-0 max-[820px]:px-3.5 max-[820px]:py-2.5"><span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#878a99]">Starts</span><strong className="text-[13px] font-medium text-[#495057]">{displayMoment(proposal.start_at)}</strong></div>
      <div className="grid min-w-0 gap-0.5 px-[18px] py-3 [overflow-wrap:anywhere] max-[820px]:px-3.5 max-[820px]:py-2.5"><span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#878a99]">Expected capacity</span><strong className="text-[13px] font-medium text-[#495057]">{proposal.expected_capacity.toLocaleString('en-IN')}</strong></div>
    </div>
    <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(290px,350px)] items-start gap-4 max-[1150px]:grid-cols-1">
      <div className="grid min-w-0 gap-4">
        <SubmittedFields proposal={proposal}/>
        <Attachments api={api} id={proposal.id} revision={revision}/>
        <AuditHistory api={api} id={proposal.id} revision={revision}/>
      </div>
      <aside className="grid min-w-0 gap-4 max-[1150px]:grid-cols-2 max-[820px]:grid-cols-1" aria-label="Administrative controls">
        <section id="review-decision" tabIndex={-1} className={controlSection}>
          <header className={panelHead}><h2 className={ui.panelTitle}>Decision</h2></header>
          <form className="grid gap-3" onSubmit={submitDecision}>
            <label className={ui.label}>Review status<select className={ui.input} value={decision} disabled={controlsDisabled} onChange={e=>{const next=e.target.value as Status;if(next!==proposal.status&&(proposal.status==='rejected'||proposal.status==='under_consideration')&&note.trim()===(proposal.admin_note??'').trim())setNote('');setDecision(next);resetMessage();}}>{statuses.map(status=><option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2"><label htmlFor="reviewer-note" className={ui.label}>Reviewer note {decision==='rejected'?'(required)':'(optional)'}</label>{note&&<button type="button" className="border-0 bg-transparent p-0 text-[11.5px] font-medium text-[#2e3191] underline" disabled={controlsDisabled} onClick={()=>{setNote('');resetMessage();}}>Clear note</button>}</div>
              <textarea id="reviewer-note" className={ui.textarea} value={note} disabled={controlsDisabled} required={decision==='rejected'} rows={4} maxLength={4000} onChange={e=>{setNote(e.target.value);resetMessage();}} placeholder="Add a clear note about the review decision."/>
              <small className="text-right text-[11px] font-normal text-[#878a99]">{note.length}/4000</small>
            </div>
            {decision==='approved'&&proposal.status!=='approved'&&<p className="text-[11.5px] leading-normal text-[#878a99]">Approval makes this event available in the approved public catalogue.</p>}
            {proposal.status==='approved'&&decision!=='approved'&&<p className="text-[11.5px] leading-normal text-[#878a99]">Changing this status will remove the event from the approved public catalogue.</p>}
            {decision==='approved'&&logisticsDirty&&<p className="unsaved-label text-[11.5px] font-medium text-[#d29c40]">Save the new venue and times before approving.</p>}
            {decisionDirty&&<p className="unsaved-label text-[11.5px] font-medium text-[#d29c40]">Unsaved decision changes</p>}
            {feedback('decision')}
            <button type="submit" className={ui.btn+' '+ui.btnPrimary+' w-full'} disabled={controlsDisabled||!decisionDirty||(decision==='approved'&&logisticsDirty)||(decision==='rejected'&&!note.trim())}>{busy==='decision'?'Saving...':'Save decision'}</button>
          </form>
        </section>
        <section className={controlSection}>
          <header className={panelHead}><h2 className={ui.panelTitle}>Logistics</h2></header>
          <form className="grid gap-3" onSubmit={submitLogistics}>
            <label className={ui.label} htmlFor="logistics-venue">Venue</label><input id="logistics-venue" className={ui.input} type="text" list="registered-venues" value={venue} required maxLength={1000} disabled={controlsDisabled} onChange={e=>{setVenue(e.target.value);resetMessage();}}/><datalist id="registered-venues">{knownVenues.map(v=><option key={v.name} value={v.name}>{v.capacity} seats</option>)}</datalist>
            <label className={ui.label}>Start date and time (IST)<input className={ui.input} type="datetime-local" value={start} required disabled={controlsDisabled} onChange={e=>{setStart(e.target.value);resetMessage();}}/></label>
            <label className={ui.label}>End date and time (IST)<input className={ui.input} type="datetime-local" value={end} required disabled={controlsDisabled} onChange={e=>{setEnd(e.target.value);resetMessage();}}/></label>
            <p className="text-[11.5px] leading-normal text-[#878a99]">Times are in IST. New assignments need an active registered venue with sufficient capacity and availability.</p>
            {logisticsDirty&&<p className="unsaved-label text-[11.5px] font-medium text-[#d29c40]">Unsaved logistics changes</p>}
            {feedback('logistics')}
            <button type="submit" className={ui.btn+' '+ui.btnPrimary+' w-full'} disabled={controlsDisabled||!logisticsDirty}>{busy==='logistics'?'Saving...':'Save logistics'}</button>
          </form>
          {api.suggestions&&<div className="mt-4"><SchedulingSuggestions proposal={proposal} load={api.suggestions} onSelect={selectSuggestion} disabled={controlsDisabled}/></div>}
        </section>
        <section className={controlSection}>
          <header className={panelHead}><h2 className={ui.panelTitle}>Featured rank</h2></header>
          <form className="grid gap-3" onSubmit={submitRank}>
            <label className={ui.label}>Featured rank<input className={ui.input} type="number" min={0} max={2147483647} step={1} value={rank} disabled={controlsDisabled} placeholder="Not featured" onChange={e=>{setRank(e.target.value);resetMessage();}}/></label>
            <p className="text-[11.5px] leading-normal text-[#878a99]">Lower ranks appear first. Leave blank to remove.</p>
            {rankDirty&&<p className="unsaved-label text-[11.5px] font-medium text-[#d29c40]">Unsaved rank changes</p>}
            {feedback('featured')}
            <button type="submit" className={ui.btn+' '+ui.btnPrimary+' w-full'} disabled={controlsDisabled||!rankDirty}>{busy==='featured'?'Saving...':'Save featured rank'}</button>
          </form>
        </section>
      </aside>
    </div>
  </article>;
}
function DetailLoader({api,id,onBack,onChanged,onGuardChange,backLabel}:Props) {
  const [proposal,setProposal]=useState<Proposal|null>(null);
  const [failure,setFailure]=useState<string|null>(null);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setProposal(null);setFailure(null);
    api.proposal(id,controller.signal).then(value=>{if(!controller.signal.aborted)setProposal(value);}).catch(err=>{
      if(!controller.signal.aborted&&!isAbortError(err))setFailure(err instanceof ApiError&&err.status===404?'This proposal is no longer available.':errorMessage(err));
    });
    return ()=>controller.abort();
  },[id,api,retry]);
  if(proposal)return <LoadedDetail api={api} proposal={proposal} onBack={onBack} onChanged={onChanged} onGuardChange={onGuardChange} backLabel={backLabel}/>;
  return <section className="proposal-detail">
    <button className={ui.btn+' '+ui.btnGhost+' mb-2 min-h-[30px] px-0 text-[12.5px] text-[#2e3191] hover:bg-transparent hover:text-[#2e3191]'} type="button" onClick={onBack}><ArrowLeft size={16}/> {backLabel}</button>
    {failure?<div className={detailSection}><div className={ui.error} role="alert"><h1 className="text-[16px] font-medium">Unable to open proposal</h1><p className="mt-1">{failure}</p><button className={ui.btn+' '+ui.btnSecondary+' mt-2'} type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></div></div>:<DetailSkeleton/>}
  </section>;
}
export function ProposalDetail(props:Props){return <DetailLoader key={props.id} {...props}/>;}
