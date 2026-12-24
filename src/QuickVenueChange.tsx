import {useEffect,useRef,useState} from 'react';
import {AlertTriangle,ArrowRight,CheckCircle2,MapPin,Search,UsersRound,X} from 'lucide-react';
import type {AdminApi} from './contracts';
import {errorMessage} from './api';
import {dateLabel,timeLabel} from './time';
import {sameBooking,type VenueBookingSnapshot,type VenueOptionsResult} from './venueChange';
import './quickVenueChange.css';

type Guard={dirty:boolean;busy:boolean};
type Props={
  api:AdminApi; booking:VenueBookingSnapshot; onClose:()=>void;
  onMoved:(booking:VenueBookingSnapshot)=>void; onOpen:()=>void;
  onGuardChange:(guard:Guard)=>void;
};
export function QuickVenueChange({api,booking,onClose,onMoved,onOpen,onGuardChange}:Props){
  const dialog=useRef<HTMLDialogElement>(null), locked=useRef(false), mounted=useRef(false);
  const [result,setResult]=useState<VenueOptionsResult|null>(null),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[search,setSearch]=useState(''),[selected,setSelected]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    mounted.current=true;const element=dialog.current;
    element?.showModal();
    return()=>{mounted.current=false;element?.close()};
  },[]);
  useEffect(()=>{
    onGuardChange({dirty:false,busy});
    return()=>onGuardChange({dirty:false,busy:false});
  },[busy,onGuardChange]);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError('');setResult(null);setSelected('');
    if(!api.venueOptions){setLoading(false);setError('Venue alternatives are unavailable. Refresh the page.');return}
    api.venueOptions(booking.id,controller.signal).then(response=>{
      if(controller.signal.aborted)return;
      if(!sameBooking(booking,response.booking)){
        setError('This booking changed since the timeline was loaded. Close and refresh the schedule.');
        return;
      }
      setResult(response);
    }).catch(err=>{if(!controller.signal.aborted)setError(errorMessage(err))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return()=>controller.abort();
  },[api,booking,revision]);
  const visible=(result?.options??[]).filter(option=>
    [option.venue_name,option.building,...option.equipment].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const chosen=visible.find(option=>option.venue_id===selected);
  const time=dateLabel(booking.start_at)+' · '+timeLabel(booking.start_at)+'–'+
    (dateLabel(booking.start_at)!==dateLabel(booking.end_at)?dateLabel(booking.end_at)+' ':'')+timeLabel(booking.end_at)+' IST';
  async function confirm(){
    if(!result||!chosen||!api.moveVenue||locked.current)return;
    locked.current=true;setBusy(true);setError('');
    try{
      const {preferred_venue,start_at,end_at,expected_capacity}=result.booking;
      const moved=await api.moveVenue(booking.id,{venue_id:chosen.venue_id,expected:{preferred_venue,start_at,end_at,expected_capacity}});
      if(mounted.current)onMoved(moved);
    }catch(err){
      if(mounted.current){setError(errorMessage(err));setSelected('');setResult(null);}
    }finally{
      locked.current=false;if(mounted.current)setBusy(false);
    }
  }
  function close(){if(!locked.current)onClose()}
  return <dialog ref={dialog} className="quick-venue-dialog" aria-labelledby="quick-venue-heading"
    onCancel={event=>{event.preventDefault();close()}}>
    <header className="quick-venue-header">
      <div><p className="eyebrow">SMART SCHEDULING</p><h2 id="quick-venue-heading">Change venue</h2><p>{booking.event_title}</p></div>
      <button type="button" className="icon-button" aria-label="Close smart scheduling" onClick={close} disabled={busy}><X size={22}/></button>
    </header>
    <div className="quick-venue-body">
      <div className="quick-venue-summary"><div><small>Current venue</small><strong>{booking.preferred_venue}</strong></div>
        <div><small>Schedule stays the same</small><strong>{time}</strong></div>
        <div><small>Expected participants</small><strong>{booking.expected_capacity.toLocaleString('en-IN')}</strong></div></div>
      <p className="quick-venue-explainer"><CheckCircle2 size={18}/> Only active rooms with enough seats, continuous opening hours and no approved booking overlap are listed. Compare facilities and location before choosing.</p>
      {loading&&<p role="status">Checking available venues…</p>}
      {error&&<div className="error-state" role="alert"><AlertTriangle size={17}/> {error}<button type="button" className="button button-secondary" disabled={busy} onClick={()=>setRevision(x=>x+1)}>Check again</button></div>}
      {result&&result.options.length>0&&<>
        <label className="quick-venue-search"><span>Filter by venue, building or equipment</span><div><Search size={18}/><input type="search" value={search} onChange={e=>{setSearch(e.target.value);setSelected('')}} disabled={busy} placeholder="e.g. projector"/></div></label>
        <p className="muted" role="status">{visible.length} suitable venue{visible.length===1?'':'s'} · best capacity fit first</p>
        <fieldset className="quick-venue-options"><legend className="sr-only">Choose an alternative venue</legend>
          {visible.map((option,index)=><label key={option.venue_id} className={'quick-venue-option'+(selected===option.venue_id?' is-selected':'')}>
            <input type="radio" name="quick-venue-option" value={option.venue_id} checked={selected===option.venue_id} onChange={()=>setSelected(option.venue_id)} disabled={busy}/>
            <div><strong>{option.venue_name}</strong><small><MapPin size={14}/> {option.building}</small>
              <small><UsersRound size={14}/> {option.capacity.toLocaleString('en-IN')} seats · {option.spare_capacity.toLocaleString('en-IN')} spare</small>
              <small>{option.equipment.length?option.equipment.join(' · '):'Equipment not recorded'}</small>
            </div>{index===0&&!search.trim()&&<span className="quick-venue-best">Best fit</span>}
          </label>)}
          {!visible.length&&<p className="muted">No rooms match this search.</p>}
        </fieldset>
      </>}
      {result&&result.options.length===0&&<div className="quick-venue-empty"><strong>No conflict-free venue at the existing time.</strong><p>Use proposal logistics if the event timing can change.</p><button type="button" className="button button-secondary" disabled={busy} onClick={onOpen}>View timing alternatives <ArrowRight size={16}/></button></div>}
    </div>
    <footer className="quick-venue-footer">
      <div><strong>{chosen?chosen.venue_name:'Select a venue'}</strong><small>Event date, time and attendance will not change.</small></div>
      <button type="button" className="button button-secondary" onClick={close} disabled={busy}>Cancel</button>
      <button type="button" className="button button-primary" disabled={loading||busy||!chosen||!api.moveVenue} onClick={()=>void confirm()}>{busy?'Moving…':'Confirm venue change'}</button>
    </footer>
  </dialog>
}
