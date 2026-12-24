import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, CalendarClock, Check, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import type { AdminApi } from './contracts';
import { errorMessage } from './api';
import { inputToIso, istInput, todayIST } from './time';
import type { VenueInput, VenueRecord, VenueRegistryDay, VenueWindowInput } from './venueRegistry';
import './venueManagement.css';

type WindowForm = { key: number; start: string; end: string };
type VenueForm = { id: string; name: string; building: string; capacity: string; equipment: string; active: boolean; revision?: string };
const emptyVenue = ():VenueForm => ({ id:crypto.randomUUID(),name:'',building:'',capacity:'',equipment:'',active:true });
const toForm = (v:VenueRecord):VenueForm => ({id:v.id,name:v.name,building:v.building,capacity:String(v.capacity),equipment:v.equipment.join('\n'),active:v.active,revision:v.updated_at});
const formatCount = (n:number) => n.toLocaleString('en-IN');

export function VenueManagement({api,onGuardChange,onChanged}:{api:AdminApi;onGuardChange:(value:{dirty:boolean;busy:boolean})=>void;onChanged:()=>void}) {
  const [date,setDate] = useState(todayIST);
  const [data,setData] = useState<VenueRegistryDay|null>(null);
  const [selectedId,setSelectedId] = useState<string|null>(null);
  const [form,setForm] = useState<VenueForm|null>(null);
  const [windows,setWindows] = useState<WindowForm[]>([]);
  const [metadataDirty,setMetadataDirty] = useState(false),[availabilityDirty,setAvailabilityDirty] = useState(false);
  const [loading,setLoading] = useState(true),[busy,setBusy] = useState(false);
  const [error,setError] = useState(''),[notice,setNotice] = useState('');
  const [revision,setRevision] = useState(0);
  const [search,setSearch] = useState('');
  const [editorRequest,setEditorRequest] = useState(0);
  const editorRef=useRef<HTMLElement|null>(null);
  const editorHeadingRef=useRef<HTMLHeadingElement|null>(null);
  const returnFocusRef=useRef<string|null>(null);
  const sequence = useRef(0), operation = useRef(false), mounted=useRef(true);
  const dirty=metadataDirty||availabilityDirty;
  const selected=data?.venues.find(v=>v.id===selectedId);
  const canDiscard=()=>!operation.current&&(!dirty||window.confirm('Discard unsaved venue changes?'));
  function setSelection(v:VenueRecord|null) {
    setSelectedId(v?.id??null);
    setForm(v?toForm(v):null);
    setWindows(v?.availability.map(w=>({key:++sequence.current,start:istInput(w.start_at),end:istInput(w.end_at)}))??[]);
    setMetadataDirty(false);setAvailabilityDirty(false);
  }
  // Maintain selection when refreshing, but discard stale forms only via explicit
  // user actions (date switch, refresh, save) that already guard dirty changes.
  const selectedRef=useRef<string|null>(null);
  selectedRef.current=selectedId;
  useEffect(()=>{
    mounted.current=true;
    const controller=new AbortController();
    setLoading(true);setError('');setData(null);
    if(!api.venues){setError('Venue registry service is unavailable.');setLoading(false);return}
    api.venues(date,controller.signal).then(result=>{
      if(controller.signal.aborted)return;
      setData(result);
      const previous=result.venues.find(v=>v.id===selectedRef.current);
      setSelection(previous??null);
    }).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return()=>controller.abort();
  },[api,date,revision]);
  useEffect(()=>()=>{mounted.current=false},[]);
  useEffect(()=>{onGuardChange({dirty,busy});return()=>onGuardChange({dirty:false,busy:false})},[dirty,busy,onGuardChange]);
  // Opening is an explicit navigation action, never triggered by a refresh or
  // a save. Focus and scroll after React commits the editor into the document.
  useEffect(()=>{
    if(!editorRequest)return;
    editorHeadingRef.current?.focus({preventScroll:true});
    editorRef.current?.scrollIntoView({behavior:'auto',block:'start'});
  },[editorRequest]);
  function edit(v:VenueRecord,trigger:HTMLButtonElement) {
    if(!canDiscard())return;
    returnFocusRef.current=trigger.id;
    setNotice('');setError('');setSelection(v);setEditorRequest(n=>n+1);
  }
  function add(trigger:HTMLButtonElement) {
    if(!canDiscard())return;
    returnFocusRef.current=trigger.id;
    setNotice('');setError('');setSelection(null);
    setForm(emptyVenue());setMetadataDirty(true);setEditorRequest(n=>n+1);
  }
  function closeEditor() {
    if(!canDiscard())return;
    setSelection(null);setNotice('');setError('');
    const triggerId=returnFocusRef.current;
    requestAnimationFrame(()=>{
      const trigger=(triggerId?document.getElementById(triggerId):null)??document.getElementById('registry-add-venue');
      if(trigger){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest',behavior:'auto'});}
    });
  }
  function update<K extends keyof VenueForm>(key:K,value:VenueForm[K]) {
    setForm(current=>current?{...current,[key]:value}:current);setMetadataDirty(true);
  }
  async function perform(action:()=>Promise<void>) {
    if(operation.current)return;
    operation.current=true;setBusy(true);setError('');setNotice('');
    try{await action()}catch(err){if(mounted.current)setError(errorMessage(err))}
    finally{operation.current=false;if(mounted.current)setBusy(false)}
  }
  function saveMetadata(e:FormEvent) {
    e.preventDefault();
    if(!form||!api.saveVenue||availabilityDirty)return;
    const capacity=Number(form.capacity);
    if(!form.name.trim()||!form.building.trim()||!Number.isInteger(capacity)||capacity<1||capacity>2147483647){
      setError('Enter a venue name, building and valid positive seating capacity.');return;
    }
    const equipment=form.equipment.split('\n').map(line=>line.trim()).filter(Boolean);
    if(equipment.length>50||equipment.some(item=>item.length>120)){setError('Use at most 50 equipment items, one per line, each up to 120 characters.');return}
    const body:VenueInput={name:form.name.trim(),building:form.building.trim(),capacity,equipment,active:form.active,...(form.revision?{expected_updated_at:form.revision}:{})};
    void perform(async()=>{
      const saved=await api.saveVenue!(form.id,body);
      if(!mounted.current)return;
      setSelectedId(saved.id);selectedRef.current=saved.id;
      setMetadataDirty(false);setNotice('Venue saved.');
      setRevision(n=>n+1);onChanged();
    });
  }
  function saveAvailability(e:FormEvent) {
    e.preventDefault();
    if(!selected||!api.saveVenueAvailability||metadataDirty)return;
    let payload:VenueWindowInput[];
    try{
      payload=windows.map(w=>({start_at:inputToIso(w.start),end_at:inputToIso(w.end)}));
      if(payload.some(w=>Date.parse(w.end_at)<=Date.parse(w.start_at)))throw new Error('Each end time must follow its start time.');
    } catch(err){setError(err instanceof Error?err.message:'Choose valid IST times.');return}
    void perform(async()=>{
      await api.saveVenueAvailability!(selected.id,date,payload,selected.updated_at);
      if(!mounted.current)return;
      setAvailabilityDirty(false);setNotice('Availability saved.');
      setRevision(n=>n+1);onChanged();
    });
  }
  function changeDate(value:string) {
    if(!value||value===date||!canDiscard())return;
    setNotice('');setDate(value);
  }
  const visible=(data?.venues??[]).filter(v=>[v.name,v.building,...v.equipment].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="venue-registry">
    <header className="page-heading"><div><p className="eyebrow">VENUE OPERATIONS</p><h1>Venue management</h1><p>Maintain verified rooms and seating capacity, and define bookable hours in IST.</p></div><div className="registry-actions">
      <button className="button button-secondary" type="button" disabled={busy||loading} onClick={()=>{if(canDiscard()){setNotice('');setRevision(n=>n+1)}}}><RefreshCw size={17}/> Refresh</button>
      <button id="registry-add-venue" className="button button-primary" type="button" disabled={busy||loading||!data||!api.saveVenue} aria-controls="registry-editor" aria-expanded={!!form&&!selectedId} onClick={e=>add(e.currentTarget)}><Plus size={18}/> Add venue</button>
    </div></header>
    <div className="registry-callout"><CalendarClock size={20}/><span>Only confirmed opening hours are eligible for smart scheduling. No hours are assumed. Existing approved proposals are preserved.</span></div>
    {!form&&error&&<div className="error-state" role="alert">{error}</div>}
    {!form&&notice&&<div className="registry-notice" role="status"><Check size={18}/>{notice}</div>}
    {form&&<section ref={editorRef} id="registry-editor" className="panel registry-edit" aria-labelledby="registry-edit-title" aria-busy={loading||busy}>
      <header className="panel-header"><div><h2 id="registry-edit-title" tabIndex={-1} ref={editorHeadingRef}>{form.revision?'Edit '+form.name:'Add a confirmed venue'}</h2><p>Use official capacity and actual facilities. Archived rooms cannot receive new bookings.</p></div><button type="button" className="button button-secondary" disabled={busy||loading} onClick={closeEditor}>Close</button></header>
      {error&&<div className="error-state registry-editor-feedback" role="alert">{error}</div>}
      {notice&&<div className="registry-notice registry-editor-feedback" role="status"><Check size={18}/>{notice}</div>}
      <form className="registry-form" onSubmit={saveMetadata}>
        <div className="registry-form-grid">
          <label>Venue name<input required maxLength={160} disabled={busy||loading||!data||availabilityDirty} value={form.name} onChange={e=>update('name',e.target.value)}/></label>
          <label>Building / location<input required maxLength={160} disabled={busy||loading||!data||availabilityDirty} value={form.building} onChange={e=>update('building',e.target.value)}/></label>
          <label>Actual seating capacity<input type="number" min="1" max="2147483647" step="1" required disabled={busy||loading||!data||availabilityDirty} value={form.capacity} onChange={e=>update('capacity',e.target.value)}/></label>
          <label>Registry status<select value={form.active?'active':'archived'} disabled={busy||loading||!data||availabilityDirty} onChange={e=>update('active',e.target.value==='active')}><option value="active">Active</option><option value="archived">Archived</option></select></label>
        </div>
        <label>Equipment (one item per line)<textarea rows={4} value={form.equipment} disabled={busy||loading||!data||availabilityDirty} onChange={e=>update('equipment',e.target.value)}/></label>
        <button type="submit" className="button button-primary" disabled={busy||loading||!data||!metadataDirty||availabilityDirty||!api.saveVenue}>{busy?'Saving…':'Save venue details'}</button>
      </form>
      {selected&&<div className="registry-availability"><h3>Opening hours · {date}</h3><label className="registry-editor-date">Opening hours date (IST)<input type="date" value={date} onChange={e=>changeDate(e.target.value)} disabled={busy||loading}/></label><p>Define one or more non-overlapping ranges for this date. A range may end at midnight of the next day. Existing approved bookings cannot be left outside available hours.</p>
        <form onSubmit={saveAvailability} className="registry-form">
          {windows.length===0&&<p>No bookable hours are configured for this date.</p>}
          {windows.map((w,i)=><div key={w.key} className="registry-window">
            <label>Interval {i+1} start (IST)<input type="datetime-local" required value={w.start} disabled={busy||loading||!data||metadataDirty} onChange={e=>{setWindows(rows=>rows.map(row=>row.key===w.key?{...row,start:e.target.value}:row));setAvailabilityDirty(true)}}/></label>
            <label>Interval {i+1} end (IST)<input type="datetime-local" required value={w.end} disabled={busy||loading||!data||metadataDirty} onChange={e=>{setWindows(rows=>rows.map(row=>row.key===w.key?{...row,end:e.target.value}:row));setAvailabilityDirty(true)}}/></label>
            <button type="button" className="button button-secondary" aria-label={'Remove interval '+(i+1)} disabled={busy||loading||!data||metadataDirty} onClick={()=>{setWindows(rows=>rows.filter(row=>row.key!==w.key));setAvailabilityDirty(true)}}><Trash2 size={17}/></button>
          </div>)}
          <div className="registry-actions"><button type="button" className="button button-secondary" disabled={busy||loading||!data||metadataDirty||windows.length>=48} onClick={()=>{setWindows(rows=>[...rows,{key:++sequence.current,start:'',end:''}]);setAvailabilityDirty(true)}}><Plus size={17}/> Add interval</button><button type="submit" className="button button-primary" disabled={busy||loading||!data||metadataDirty||!availabilityDirty||!api.saveVenueAvailability}>Save availability</button></div>
        </form>
      </div>}
    </section>}
    <section className="panel registry-directory">
      <header className="panel-header"><div><h2>Venue directory</h2><p>{data?formatCount(data.venues.length)+' registered · '+formatCount(data.venues.filter(v=>v.active).length)+' active':'Rooms added by administrators'}</p></div></header>
      <div className="registry-filters"><label>Search venues<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, building or equipment"/></label><label>Availability date (IST)<input type="date" value={date} onChange={e=>changeDate(e.target.value)} disabled={busy||loading}/></label></div>
      {loading?<p role="status">Loading venue records…</p>:data&&visible.length===0?<div className="empty-state"><Building2 size={26}/><strong>{data.venues.length?'No matching venues':'No venues registered yet'}</strong><p>{data.venues.length?'Try another search.':'Add a confirmed campus venue to start planning.'}</p></div>:
      <div className="registry-cards">{visible.map(v=><article className={'registry-card'+(selectedId===v.id?' selected':'')} key={v.id}>
        <div className="registry-card-title"><Building2 size={21}/><div><h3>{v.name}</h3><p>{v.building}</p></div><span className={'status-badge '+(v.active?'status-approved':'status-rejected')}>{v.active?'Active':'Archived'}</span></div>
        <div className="registry-card-cap"><Users size={17}/><strong>{formatCount(v.capacity)}</strong> seats</div>
        <p className="registry-card-equipment">{v.equipment.length?v.equipment.join(' · '):'No equipment listed'}</p>
        <p className="registry-card-slots">{v.availability.length?formatCount(v.availability.length)+' availability interval(s)':'No opening hours on selected date'}</p>
        <button id={'registry-manage-'+v.id} type="button" className="button button-secondary" disabled={busy||loading} aria-label={'Manage '+v.name} aria-controls="registry-editor" aria-expanded={selectedId===v.id&&!!form} onClick={e=>edit(v,e.currentTarget)}>Manage venue</button>
      </article>)}</div>}
    </section>
  </section>;
}
