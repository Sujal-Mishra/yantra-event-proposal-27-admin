'use client';
import {SchedulingSuggestions} from '@/components/proposals/SchedulingSuggestions';
import type {ScheduleSuggestion} from '@/lib/schedulingSuggestions';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, CalendarClock, Check, ChevronDown, ClipboardList, Download, FileText, History, ImageOff, MapPin, Star, Users } from 'lucide-react';
import { ApiError, errorMessage, venueClashes } from '@/lib/api';
import { statusLabels, typeLabels, type AdminApi, type Audit, type Conflict, type LogisticsUpdate, type Proposal, type ProposalDocument, type Status, type StatusUpdate } from '@/lib/contracts';
import { dateLabel, inputToIso, istInput, money, timeLabel } from '@/lib/time';

type Props = { api: AdminApi; id: string; onBack: () => void; onChanged: () => void; onGuardChange:(value:{dirty:boolean;busy:boolean})=>void; backLabel:string };
type Mutation = { kind: 'decision'; body: StatusUpdate } | { kind: 'logistics'; body: LogisticsUpdate } | { kind: 'featured'; rank: number | null };
type ConflictState = { pending: Extract<Mutation, {kind:'decision' | 'logistics'}>; clashes: Conflict[] };
const statuses: Status[] = ['pending','under_consideration','approved','rejected'];
const actionLabels: Record<string,string> = {
  created: 'Proposal submitted', updated: 'Proposal updated', logo_changed: 'Logo changed',
  status_changed: 'Review decision changed', logistics_changed: 'Logistics updated',
};
const detailLabels: Record<string,string> = {
  competition_structure: 'Competition structure', competition_rules: 'Competition rules', judgement_criteria: 'Judging criteria',
  faqs: 'Frequently asked questions', team_size: 'Team size', workshop_outcome: 'Workshop outcome',
  workshop_type: 'Workshop type', speaker_name: 'Speaker name',
};
function label(key:string) {
  return detailLabels[key] ?? key.replace(/[_-]/g,' ').replace(/^./,c=>c.toUpperCase());
}
function displayMoment(value:string) { return dateLabel(value) + ', ' + timeLabel(value) + ' IST'; }
function statusText(value:unknown) {
  return typeof value==='string' && Object.prototype.hasOwnProperty.call(statusLabels,value) ? statusLabels[value as Status] : null;
}
function displayValue(value:unknown):ReactNode {
  if(value === null || value === undefined || value === '') return <span className="muted">Not provided</span>;
  if(typeof value === 'boolean') return value?'Yes':'No';
  if(typeof value === 'string' || typeof value === 'number') return String(value);
  if(Array.isArray(value))return value.length ? <ul className="detail-field-value">{value.map((v,i)=><li key={i}>{displayValue(v)}</li>)}</ul> : <span className="muted">Not provided</span>;
  if(typeof value === 'object')return <dl className="detail-field-value">{Object.entries(value).map(([key,v])=><div key={key}><dt>{label(key)}</dt><dd>{displayValue(v)}</dd></div>)}</dl>;
  return String(value);
}
function Field({name,children}:{name:string; children:ReactNode}) {
  return <div><dt>{name}</dt><dd>{children}</dd></div>;
}
function Logo({api,proposal}:{api:AdminApi;proposal:Proposal}) {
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
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>{controller.abort();if(localUrl)URL.revokeObjectURL(localUrl);};
  },[api,proposal.id,proposal.logo_url,proposal.updated_at]);
  return <div className="proposal-logo">
    {url&&!failed?<img src={url} alt={proposal.event_title+' logo'} onError={()=>setFailed(true)}/>:
    <span title={proposal.logo_url?failed?'Logo unavailable':'Loading logo':'No logo submitted'} aria-label={proposal.logo_url?failed?'Logo unavailable':'Loading logo':'No logo submitted'}><ImageOff size={24}/></span>}
  </div>;
}
function StatusBadge({status}:{status:Status}) { return <span className={'status-badge status-'+status}>{statusLabels[status]}</span>; }
function HistoryValue({value}:{value:unknown}) {
  if(!value||typeof value!=='object'||Array.isArray(value))return <>{displayValue(value)}</>;
  const entries=Object.entries(value);
  if(!entries.length)return <span className="muted">No previous value</span>;
  return <dl className="history-changes">
    {entries.map(([key,val])=><div key={key}><dt>{label(key)}</dt><dd>{key==='status'?statusText(val)??displayValue(val):key.endsWith('_at')&&typeof val==='string'?displayMoment(val):displayValue(val)}</dd></div>)}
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
      if(!controller.signal.aborted)setItems([...result].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)));
    }).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err));});
    return ()=>controller.abort();
  },[api,id,revision,attempt]);
  return <section className="panel detail-section" aria-labelledby="audit-heading">
    <header className="panel-header"><div><p className="eyebrow">Activity log</p><h2 id="audit-heading"><History size={19}/> Audit history</h2></div></header>
    {error?<div className="error-state" role="alert">{error} <button type="button" className="button button-secondary" onClick={()=>setAttempt(n=>n+1)}>Retry history</button></div>:
      !items?<p className="muted" role="status">Loading activity...</p>:
      items.length===0?<p className="muted">No recorded activity yet.</p>:
      <ol className="history-list">{items.map(item=><li className="history-item" key={item.id}>
        <strong>{actionLabels[item.action]??label(item.action)}</strong>
        <div className="history-meta"><span>{item.actor_email}</span><time dateTime={item.created_at}>{displayMoment(item.created_at)}</time></div>
        <details><summary>View change details <ChevronDown size={14}/></summary>
          <div className="history-changes"><div><h4>Before</h4><HistoryValue value={item.from_value}/></div><div><h4>After</h4><HistoryValue value={item.to_value}/></div></div>
        </details>
      </li>)}</ol>}
  </section>;
}
function Attachments({api,id}:{api:AdminApi;id:string}) {
  const [documents,setDocuments]=useState<ProposalDocument[]|null>(null);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [downloading,setDownloading]=useState<string|null>(null);
  const downloadController=useRef<AbortController|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    setDocuments(null);setError('');
    api.documents(id,controller.signal).then(items=>{
      if(!controller.signal.aborted)setDocuments(items);
    }).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err));});
    return()=>{controller.abort();downloadController.current?.abort();};
  },[api,id,retry]);
  async function download(item:ProposalDocument){
    if(downloadController.current)return;
    const controller=new AbortController();downloadController.current=controller;setDownloading(item.kind);setError('');
    try{
      const blob=await api.document(id,item.kind,controller.signal);
      if(controller.signal.aborted)return;
      const link=document.createElement('a'),url=URL.createObjectURL(blob);
      link.href=url;link.download=item.file_name.replace(/[\\/\x00-\x1f]/g,'_')||'attachment';document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(err){if(!controller.signal.aborted)setError(errorMessage(err));}
    finally{downloadController.current=null;if(!controller.signal.aborted)setDownloading(null);}
  }
  return <section className="panel detail-section" aria-labelledby="attachments-title">
    <header className="panel-header"><div><p className="eyebrow">Submission files</p><h2 id="attachments-title"><FileText size={19}/> Attachments</h2></div></header>
    {error&&<div role="alert" className="error-state">{error} <button type="button" className="button button-secondary" onClick={()=>setRetry(x=>x+1)}>Retry attachments</button></div>}
    {!documents&&!error&&<p className="muted" role="status">Loading attachments...</p>}
    {documents?.length===0&&<p className="muted">No attachments submitted.</p>}
    {documents&&documents.length>0&&<ul className="attachment-list">{documents.map(item=><li key={item.kind}>
      <div><strong>{item.kind==='budget'?'Budget document':'Event description'}</strong><span className="muted">{item.file_name}</span></div>
      <button type="button" className="button button-secondary" disabled={downloading!==null} onClick={()=>void download(item)}><Download size={16}/>{downloading===item.kind?'Downloading…':'Download'}</button>
    </li>)}</ul>}
  </section>;
}
function SubmittedFields({proposal}:{proposal:Proposal}) {
  const eligible=[proposal.eligibility_first_year?'1st year':null,proposal.eligibility_second_year?'2nd year':null,proposal.eligibility_third_year?'3rd year':null,proposal.eligibility_fourth_year?'4th year':null].filter(Boolean);
  const details=proposal.details&&typeof proposal.details==='object'&&!Array.isArray(proposal.details)?Object.entries(proposal.details):[];
  return <>
    <section className="panel detail-section">
      <header className="panel-header"><div><p className="eyebrow">Submission</p><h2><FileText size={19}/> Event overview</h2></div><span className="muted">Read-only details</span></header>
      <p className="detail-description">{proposal.description||'No description provided.'}</p>
      <dl className="detail-list">
        <Field name="Event type">{typeLabels[proposal.type]??proposal.type}</Field>
        <Field name="Organizing club / chapter">{displayValue(proposal.cc_name)}</Field>
        <Field name="Collaborating organization">{displayValue(proposal.collaborating_cc)}</Field>
        {proposal.event_category!=null&&<Field name="Category">{displayValue(proposal.event_category)}</Field>}
        {proposal.event_subcategory!=null&&<Field name="Subcategory">{displayValue(proposal.event_subcategory)}</Field>}
        {proposal.tagline!=null&&<Field name="Tagline">{displayValue(proposal.tagline)}</Field>}
        {proposal.chief_guest_judge_details!=null&&<Field name="Chief guests / judges">{displayValue(proposal.chief_guest_judge_details)}</Field>}
        {proposal.previously_organized!=null&&<Field name="Previously organized">{displayValue(proposal.previously_organized)}</Field>}
        <Field name="Eligible years">{eligible.length?eligible.join(', '):'Not specified'}</Field>
      </dl>
      <h3 className="detail-subheading">Event-specific information</h3>
      {details.length?<dl className="detail-list">{details.map(([key,value])=><Field key={key} name={label(key)}>{displayValue(value)}</Field>)}</dl>:<p className="muted">No additional event details submitted.</p>}
    </section>
    <section className="panel detail-section">
      <header className="panel-header"><div><p className="eyebrow">Planning</p><h2><CalendarClock size={19}/> Schedule & resources</h2></div><span className="muted">All times IST</span></header>
      <dl className="detail-list">
        <Field name="Preferred venue">{displayValue(proposal.preferred_venue)}</Field>
        <Field name="Expected capacity">{displayValue(proposal.expected_capacity)}</Field>
        <Field name="Start">{displayMoment(proposal.start_at)}</Field>
        <Field name="End">{displayMoment(proposal.end_at)}</Field>
        <Field name="Duration">{proposal.duration_minutes} minutes</Field>
        <Field name="Overnight">{proposal.is_overnight?'Yes':'No'}</Field>
        <Field name="Expected sponsorship">{money(proposal.expected_sponsorship)}</Field>
        <Field name="Expected prize money">{money(proposal.expected_prize_money)}</Field>
        {proposal.registration_type!=null&&<Field name="Registration">{proposal.registration_type==='paid'?'Paid':'Free'}</Field>}
        {proposal.registration_fee!=null&&<Field name="Fee before GST">{money(proposal.registration_fee)}</Field>}
        {proposal.gst_percent!=null&&<Field name="GST">{proposal.gst_percent}%</Field>}
        {proposal.fee_calculation_method!=null&&<Field name="Fee basis">{proposal.fee_calculation_method==='per_team'?'Per team':'Per individual'}</Field>}
        {proposal.event_format!=null&&<Field name="Format">{proposal.event_format==='team'?'Team':'Individual'}</Field>}
        {proposal.min_team_members!=null&&proposal.max_team_members!=null&&<Field name="Team size">{proposal.min_team_members}–{proposal.max_team_members} members</Field>}
        {proposal.event_open_for!=null&&<Field name="Open to">{label(proposal.event_open_for)}</Field>}
      </dl>
    </section>
    <section className="panel detail-section">
      <header className="panel-header"><div><p className="eyebrow">Private contact information</p><h2><Users size={19}/> Organizer & submission</h2></div></header>
      <dl className="detail-list">
        <Field name="Point of contact">{displayValue(proposal.poc_name)}</Field>
        <Field name="Registration number">{displayValue(proposal.poc_registration_number)}</Field>
        <Field name="Contact number">{displayValue(proposal.poc_contact)}</Field>
        {proposal.requester_whatsapp!=null&&<Field name="Requester WhatsApp">{displayValue(proposal.requester_whatsapp)}</Field>}
        <Field name="Submitted by">{displayValue(proposal.submitted_by_email)}</Field>
        <Field name="Submitted on">{displayMoment(proposal.created_at)}</Field>
        <Field name="Last updated">{displayMoment(proposal.updated_at)}</Field>
        <Field name="Proposal ID">{proposal.id}</Field>
        <Field name="Submitter ID">{proposal.submitted_by_user_id}</Field>
      </dl>
    </section>
  </>;
}
function ConflictBox({state,confirmed,setConfirmed,onCancel,onOverride,busy}:{state:ConflictState;confirmed:boolean;setConfirmed:(value:boolean)=>void;onCancel:()=>void;onOverride:()=>void;busy:boolean}) {
  return <div className="conflict-box" role="alert">
    <h3><AlertTriangle size={19}/> Venue conflict detected</h3>
    <p>The selected time overlaps {state.clashes.length===1?'an approved event':'approved events'} at this venue.</p>
    <ul className="conflict-list">{state.clashes.map(clash=><li key={clash.id}><strong>{clash.event_title}</strong><span>{displayMoment(clash.start_at)} to {displayMoment(clash.end_at)}</span></li>)}</ul>
    <p>Adjust the schedule or explicitly override this conflict. An override can leave events booked in the same venue at the same time.</p>
    <label className="confirmation-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this venue conflict override.</label>
    <div className="button-row">
      <button type="button" className="button button-secondary" disabled={busy} onClick={onCancel}>Cancel override</button>
      <button type="button" className="button button-danger" disabled={busy||!confirmed} onClick={onOverride}>{busy?'Saving...':state.pending.kind==='decision'?'Override and approve':'Override and save logistics'}</button>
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
    }).catch(()=>{if(!controller.signal.aborted)setKnownVenues([]);});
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
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  function resetConflict(){setConflict(null);setConfirmed(false);}
  function resetMessage(){setNotice(null);setFailure(null);resetConflict();}
  const decisionDirty=proposal.status!==decision||(proposal.admin_note??'')!==note.trim();
  const logisticsDirty=proposal.preferred_venue!==venue.trim()||istInput(proposal.start_at)!==start||istInput(proposal.end_at)!==end||
    (chosenSuggestion!==null&&((start===istInput(chosenSuggestion.start_at)&&Date.parse(chosenSuggestion.start_at)!==Date.parse(proposal.start_at))||(end===istInput(chosenSuggestion.end_at)&&Date.parse(chosenSuggestion.end_at)!==Date.parse(proposal.end_at))));
  function selectSuggestion(suggestion:ScheduleSuggestion){
    if(lock.current)return;
    setChosenSuggestion(suggestion);setVenue(suggestion.venue_name);
    setStart(istInput(suggestion.start_at));setEnd(istInput(suggestion.end_at));resetMessage();
  }
  const rankDirty=rank.trim()!==(proposal.featured_rank===null?'':String(proposal.featured_rank));
  useEffect(()=>{onGuardChange({dirty:decisionDirty||logisticsDirty||rankDirty,busy:!!busy});return()=>onGuardChange({dirty:false,busy:false});},[decisionDirty,logisticsDirty,rankDirty,busy,onGuardChange]);
  async function mutate(action:Mutation,force=false){
    if(lock.current)return;
    if(force&&action.kind==='featured')return;
    lock.current=true;
    setBusy(action.kind);setFailure(null);setNotice(null);
    if(!force)resetConflict();
    try {
      let updated:Proposal;
      if(action.kind==='decision')updated=await api.status(proposal.id,force?{...action.body,force:true}:action.body);
      else if(action.kind==='logistics')updated=await api.logistics(proposal.id,force?{...action.body,force:true}:action.body);
      else updated=await api.featured(proposal.id,action.rank);
      if(!mounted.current){onChanged();return;}
      setProposal(updated);
      if(action.kind==='decision'){setDecision(updated.status);setNote(updated.admin_note??'');if(!logisticsDirty){setVenue(updated.preferred_venue);setStart(istInput(updated.start_at));setEnd(istInput(updated.end_at));setChosenSuggestion(null);}}
      if(action.kind==='logistics'){setChosenSuggestion(null);setVenue(updated.preferred_venue);setStart(istInput(updated.start_at));setEnd(istInput(updated.end_at));}
      if(action.kind==='featured')setRank(updated.featured_rank===null?'':String(updated.featured_rank));
      resetConflict();
      setRevision(n=>n+1);
      setNotice({kind:action.kind,text:action.kind==='decision'?'Review decision saved.':action.kind==='logistics'?'Event logistics updated.':'Featured rank updated.'});
      onChanged();
    } catch(err) {
      if(!mounted.current)return;
      const clashes=venueClashes(err);
      if(action.kind!=='featured'&&clashes.length>0&&((action.kind==='decision'&&action.body.status==='approved')||action.kind==='logistics')){
        setConflict({pending:action,clashes});setConfirmed(false);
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
    if(decision==='rejected'&&!note.trim()){setFailure({kind:'decision',text:'Enter a reviewer note before rejecting this proposal.'});return;}
    void mutate({kind:'decision',body:{status:decision,...(note.trim()?{admin_note:note.trim()}:{})}});
  }
  function submitLogistics(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!logisticsDirty)return;
    resetMessage();
    try{
      if(!venue.trim())throw new Error('Enter a venue.');
      // Preserve exact original timestamps when that individual input is unchanged.
      const startAt=chosenSuggestion&&start===istInput(chosenSuggestion.start_at)?chosenSuggestion.start_at:start===istInput(proposal.start_at)?proposal.start_at:inputToIso(start);
      const endAt=chosenSuggestion&&end===istInput(chosenSuggestion.end_at)?chosenSuggestion.end_at:end===istInput(proposal.end_at)?proposal.end_at:inputToIso(end);
      if(Date.parse(startAt)>=Date.parse(endAt))throw new Error('The end time must be after the start time.');
      void mutate({kind:'logistics',body:{preferred_venue:venue.trim(),start_at:startAt,end_at:endAt}});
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
      {failure?.kind===kind&&<div className="error-state" role="alert">{failure.text}</div>}
      {notice?.kind===kind&&<div className="detail-banner" role="status"><Check size={17}/> {notice.text}</div>}
      {conflict?.pending.kind===kind&&<ConflictBox state={conflict} confirmed={confirmed} setConfirmed={setConfirmed} onCancel={resetConflict} onOverride={()=>{if(confirmed)void mutate(conflict.pending,true);}} busy={Boolean(busy)}/>}
    </>;
  }
  const controlsDisabled=Boolean(busy);
  return <article className="proposal-detail">
    <button className="button button-ghost" type="button" onClick={onBack} disabled={controlsDisabled}><ArrowLeft size={17}/> {backLabel}</button>
    <header className="page-heading detail-header">
      <Logo api={api} proposal={proposal}/>
      <div><p className="eyebrow">Event proposal</p><h1>{proposal.event_title}</h1><p>{proposal.cc_name} · {typeLabels[proposal.type]??proposal.type}</p></div>
      <StatusBadge status={proposal.status}/>
    </header>
    <div className="review-summary" aria-label="Proposal at a glance">
      <div><span>Venue</span><strong>{proposal.preferred_venue||'Not specified'}</strong></div>
      <div><span>Starts (IST)</span><strong>{displayMoment(proposal.start_at)}</strong></div>
      <div><span>Expected capacity</span><strong>{proposal.expected_capacity.toLocaleString('en-IN')}</strong></div>
      <button type="button" className="button button-secondary" onClick={()=>{const target=document.getElementById('review-decision');target?.scrollIntoView({block:'start'});target?.focus({preventScroll:true});}}>Go to review decision</button>
    </div>
    <div className="detail-grid">
      <div className="detail-main">
        <SubmittedFields proposal={proposal}/>
        <Attachments api={api} id={proposal.id}/>
        <AuditHistory api={api} id={proposal.id} revision={revision}/>
      </div>
      <aside className="detail-controls" aria-label="Administrative controls">
        <section id="review-decision" tabIndex={-1} className="panel detail-section">
          <header className="panel-header"><div><p className="eyebrow">Review</p><h2><ClipboardList size={19}/> Decision</h2></div></header>
          <form className="form-stack fields" onSubmit={submitDecision}>
            <label>Review status<select value={decision} disabled={controlsDisabled} onChange={e=>{setDecision(e.target.value as Status);resetMessage();}}>
              {statuses.map(status=><option key={status} value={status}>{statusLabels[status]}</option>)}
            </select></label>
            <label>Reviewer note {decision==='rejected'?'(required)':'(optional)'}
              <textarea value={note} disabled={controlsDisabled} required={decision==='rejected'} rows={4} onChange={e=>{setNote(e.target.value);resetMessage();}} placeholder="Add a clear note about the review decision."/>
            </label>
            {decision==='approved'&&proposal.status!=='approved'&&<p className="muted">Approval makes this event available in the approved public catalogue.</p>}
            {proposal.status==='approved'&&decision!=='approved'&&<p className="muted">Changing this status will remove the event from the approved public catalogue.</p>}
            {decision==='approved'&&logisticsDirty&&<p className="unsaved-label">Save the new venue and times before approving.</p>}
            {decisionDirty&&<p className="unsaved-label">Unsaved decision changes</p>}
            {feedback('decision')}
            <div className="form-actions"><button type="submit" className="button button-primary" disabled={controlsDisabled||!decisionDirty||(decision==='approved'&&logisticsDirty)||(decision==='rejected'&&!note.trim())}>{busy==='decision'?'Saving...':'Save decision'}</button></div>
          </form>
        </section>
        <section className="panel detail-section">
          <header className="panel-header"><div><p className="eyebrow">Schedule</p><h2><MapPin size={19}/> Logistics</h2></div></header>
          <form className="form-stack fields" onSubmit={submitLogistics}>
            <label>Venue<input type="text" list="registered-venues" value={venue} required disabled={controlsDisabled} onChange={e=>{setVenue(e.target.value);resetMessage();}}/><datalist id="registered-venues">{knownVenues.map(v=><option key={v.name} value={v.name}>{v.capacity} seats</option>)}</datalist></label>
            <label>Start date and time (IST)<input type="datetime-local" value={start} required disabled={controlsDisabled} onChange={e=>{setStart(e.target.value);resetMessage();}}/></label>
            <label>End date and time (IST)<input type="datetime-local" value={end} required disabled={controlsDisabled} onChange={e=>{setEnd(e.target.value);resetMessage();}}/></label>
            <p className="muted">Dates are entered in Indian Standard Time (UTC+05:30). New assignments must use active registered venues with adequate seating and configured availability. The server rechecks overlaps on save. Expected attendance is read-only.</p>
            {logisticsDirty&&<p className="unsaved-label">Unsaved logistics changes</p>}
            {feedback('logistics')}
            <div className="form-actions"><button type="submit" className="button button-primary" disabled={controlsDisabled||!logisticsDirty}>{busy==='logistics'?'Saving...':'Save logistics'}</button></div>
          </form>
          {api.suggestions&&<SchedulingSuggestions proposal={proposal} load={api.suggestions} onSelect={selectSuggestion} disabled={controlsDisabled}/>}
        </section>
        <section className="panel detail-section">
          <header className="panel-header"><div><p className="eyebrow">Catalogue</p><h2><Star size={19}/> Featured rank</h2></div></header>
          <form className="form-stack fields" onSubmit={submitRank}>
            <label>Featured rank<input type="number" min={0} max={2147483647} step={1} value={rank} disabled={controlsDisabled} placeholder="Not featured" onChange={e=>{setRank(e.target.value);resetMessage();}}/></label>
            <p className="muted">Lower ranks appear first among approved events. Leave blank to remove the rank; zero is valid.</p>
            {rankDirty&&<p className="unsaved-label">Unsaved rank changes</p>}
            {feedback('featured')}
            <div className="form-actions"><button type="submit" className="button button-primary" disabled={controlsDisabled||!rankDirty}>{busy==='featured'?'Saving...':'Save featured rank'}</button></div>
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
    api.proposal(id,controller.signal).then(value=>{
      if(!controller.signal.aborted)setProposal(value);
    }).catch(err=>{
      if(!controller.signal.aborted)setFailure(err instanceof ApiError&&err.status===404?'This proposal is no longer available.':errorMessage(err));
    });
    return ()=>controller.abort();
  },[id,api,retry]);
  if(proposal)return <LoadedDetail api={api} proposal={proposal} onBack={onBack} onChanged={onChanged} onGuardChange={onGuardChange} backLabel={backLabel}/>;
  return <section className="proposal-detail">
    <button className="button button-ghost" type="button" onClick={onBack}><ArrowLeft size={17}/> {backLabel}</button>
    <div className="panel detail-section">
      {failure?<div className="error-state" role="alert"><h1>Unable to open proposal</h1><p>{failure}</p><button className="button button-secondary" type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:
        <div className="empty-state" role="status"><h1>Loading proposal...</h1><p className="muted">Fetching submission and review information.</p></div>}
    </div>
  </section>;
}
export function ProposalDetail(props:Props){return <DetailLoader key={props.id} {...props}/>;}
