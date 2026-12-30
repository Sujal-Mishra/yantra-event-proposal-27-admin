'use client';
import {useEffect,useRef,useState} from 'react';
import {AlertTriangle,ArrowRight,CheckCircle2,MapPin,Search,UsersRound,X} from 'lucide-react';
import type {AdminApi,Conflict} from '@/lib/contracts';
import {ApiError,errorMessage,isAbortError,venueClashes} from '@/lib/api';
import {dateLabel,timeLabel} from '@/lib/time';
import {sameBooking,type VenueBookingSnapshot,type VenueOptionsResult} from '@/lib/venueChange';
import {venueLabel} from '@/lib/venueSchedule';
import {ui} from '@/lib/ui';
import {Skeleton} from '@/components/Skeleton';

type Guard={dirty:boolean;busy:boolean};
const permanentCodes=new Set(['BOOKING_STALE','BOOKING_ALREADY_STARTED','BOOKING_NOT_APPROVED','INVALID_PROPOSAL_DURATION','NOT_FOUND','VENUE_NOT_FOUND','VENUE_INACTIVE','VENUE_UNCHANGED','WRITE_CONFLICT']);
type Props={api:AdminApi; booking:VenueBookingSnapshot; onClose:()=>void; onMoved:(booking:VenueBookingSnapshot)=>void; onOpen:()=>void; onGuardChange:(guard:Guard)=>void; onRefreshSchedule?:()=>void; currentVenueLabel?:string;};
export function QuickVenueChange({api,booking,onClose,onMoved,onOpen,onGuardChange,onRefreshSchedule,currentVenueLabel}:Props){
  const dialog=useRef<HTMLDialogElement>(null), locked=useRef(false), mounted=useRef(false);
  const [result,setResult]=useState<VenueOptionsResult|null>(null),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[search,setSearch]=useState(''),[selected,setSelected]=useState('');
  const [busy,setBusy]=useState(false),[permanent,setPermanent]=useState(false),[clashes,setClashes]=useState<Conflict[]>([]);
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
    setLoading(true);setError('');setResult(null);setSelected('');setPermanent(false);setClashes([]);
    if(!api.venueOptions){setLoading(false);setError('Venue alternatives are unavailable. Refresh the page.');setPermanent(true);return}
    api.venueOptions(booking.id,controller.signal).then(response=>{
      if(controller.signal.aborted)return;
      if(!sameBooking(booking,response.booking)){
        setError('This booking changed since the timeline was loaded. Refresh the schedule to review it.');
        setPermanent(true);
        return;
      }
      setResult(response);
    }).catch(err=>{
      if(controller.signal.aborted||isAbortError(err))return;
      setError(errorMessage(err));
      if(err instanceof ApiError&&permanentCodes.has(err.code))setPermanent(true);
    })
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return()=>controller.abort();
  },[api,booking,revision]);
  const visible=(result?.options??[]).filter(option=>[option.venue_name,option.building,...(option.equipment??[])].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const chosen=visible.find(option=>option.venue_id===selected);
  const time=dateLabel(booking.start_at)+' · '+timeLabel(booking.start_at)+'–'+(dateLabel(booking.start_at)!==dateLabel(booking.end_at)?dateLabel(booking.end_at)+' ':'')+timeLabel(booking.end_at)+' IST';
  async function confirm(){
    if(!result||!chosen||!api.moveVenue||locked.current)return;
    locked.current=true;setBusy(true);setError('');
    try{
      setClashes([]);
      const {preferred_venue,start_at,end_at,expected_capacity}=result.booking;
      const moved=await api.moveVenue(booking.id,{venue_id:chosen.venue_id,expected:{preferred_venue,start_at,end_at,expected_capacity}});
      if(mounted.current)onMoved(moved);
    }catch(err){
      if(mounted.current&&!isAbortError(err)){
        const conflictList=venueClashes(err);
        setError(errorMessage(err));setSelected('');
        if(conflictList.length){setClashes(conflictList);}
        else if(err instanceof ApiError&&permanentCodes.has(err.code)){setResult(null);setPermanent(true);}
        else{setClashes([]);}
      }
    }finally{
      locked.current=false;if(mounted.current)setBusy(false);
    }
  }
  function close(){if(!locked.current)onClose()}
  function refreshOrClose(){if(!locked.current){if(onRefreshSchedule)onRefreshSchedule();else onClose();}}
  return <dialog ref={dialog} className="quick-venue-dialog m-auto max-h-[calc(100dvh-24px)] w-[min(700px,calc(100vw-24px))] overflow-auto rounded border-0 bg-white p-0 text-[#495057] shadow-[0_20px_50px_rgba(33,37,41,0.28)] backdrop:bg-[#212529]/55" aria-labelledby="quick-venue-heading"
    onCancel={event=>{event.preventDefault();close()}}>
    <header className="sticky top-0 z-[2] flex justify-between gap-3 border-b border-[#e9ebec] bg-white px-5 py-4 max-[820px]:px-3.5 max-[820px]:py-3.5">
      <div><h2 id="quick-venue-heading" className="text-[16px] font-medium text-[#495057]">Change venue</h2><p className="mt-0.5 text-[12px] text-[#878a99]">{booking.event_title}</p></div>
      <button type="button" className={ui.iconBtn} aria-label="Close smart scheduling" onClick={close} disabled={busy}><X size={19}/></button>
    </header>
    <div className="grid gap-3.5 px-5 py-[18px] max-[820px]:px-3.5 max-[820px]:py-3.5">
      <div className="quick-venue-summary grid grid-cols-[1fr_1.4fr_1fr] gap-2.5 rounded bg-[#f3f6f9] p-3 max-[820px]:grid-cols-2 max-[540px]:grid-cols-1">
        <div className="min-w-0"><small className="block text-[11px] leading-snug text-[#878a99]">Current venue</small><strong className="mt-0.5 block break-words text-[12.5px] font-medium text-[#495057]">{currentVenueLabel??venueLabel(booking.preferred_venue)}</strong></div>
        <div className="min-w-0 max-[820px]:col-span-full max-[820px]:row-start-2 max-[540px]:col-span-1 max-[540px]:row-auto"><small className="block text-[11px] leading-snug text-[#878a99]">Schedule stays the same</small><strong className="mt-0.5 block break-words text-[12.5px] font-medium text-[#495057]">{time}</strong></div>
        <div className="min-w-0"><small className="block text-[11px] leading-snug text-[#878a99]">Expected participants</small><strong className="mt-0.5 block break-words text-[12.5px] font-medium text-[#495057]">{booking.expected_capacity.toLocaleString('en-IN')}</strong></div>
      </div>
      <p className="flex items-start gap-2 rounded bg-[#e9eaf8] px-3 py-2.5 text-[12px] leading-normal text-[#252973]"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/> Active rooms with enough seats, configured availability and no overlap.</p>
      {loading&&<div className="grid gap-2" role="status" aria-label="Checking available venues">
        <span className="sr-only">Checking available venues…</span>
        {Array.from({length:3},(_,index)=><div key={index} className="flex items-start gap-2.5 rounded border border-[#e9ebec] bg-white p-3">
          <Skeleton className="mt-0.5 h-4 w-4 rounded-full"/>
          <div className="grid flex-1 gap-1.5"><Skeleton className="h-3 w-[45%]"/><Skeleton className="h-2.5 w-[35%]"/><Skeleton className="h-2.5 w-[55%]"/></div>
          <Skeleton className="h-5 w-14 rounded"/>
        </div>)}
      </div>}
      {error&&<div className={ui.error+' grid gap-2'} role="alert"><div className="flex flex-wrap items-center gap-2"><AlertTriangle size={16}/> {error}</div>{clashes.length>0&&<ul className="grid list-disc gap-1 pl-4 text-[12px]">{clashes.map(clash=>{const startDay=dateLabel(clash.start_at),endDay=dateLabel(clash.end_at);return <li key={clash.id}><strong className="font-medium">{clash.event_title}</strong> · {startDay} {timeLabel(clash.start_at)}–{endDay!==startDay?endDay+' ':''}{timeLabel(clash.end_at)} IST</li>;})}</ul>}<div className="flex flex-wrap gap-2">{permanent?<button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={busy} onClick={refreshOrClose}>{onRefreshSchedule?'Refresh schedule':'Close'}</button>:<button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={busy} onClick={()=>setRevision(x=>x+1)}>Check again</button>}</div></div>}
      {result&&result.options.length>0&&<>
        <label className={ui.label}>Filter by venue, building or equipment<div className="relative flex items-center"><Search size={15} className="pointer-events-none absolute left-3 text-[#878a99]"/><input className={ui.input+' pl-9'} type="search" value={search} onChange={e=>{setSearch(e.target.value);setSelected('')}} disabled={busy} placeholder="e.g. projector"/></div></label>
        <p className="text-[12px] text-[#878a99]" role="status">{visible.length} suitable venue{visible.length===1?'':'s'} · best capacity fit first</p>
        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0"><legend className="sr-only">Choose an alternative venue</legend>
          {visible.map((option,index)=><label key={option.venue_id} className={'quick-venue-option flex cursor-pointer items-start gap-2.5 rounded border p-3 '+(selected===option.venue_id?'is-selected border-[#2e3191] bg-[#f3f4fb] ring-1 ring-[#2e3191]':'border-[#e9ebec] bg-white')}>
            <input type="radio" name="quick-venue-option" value={option.venue_id} checked={selected===option.venue_id} onChange={()=>setSelected(option.venue_id)} disabled={busy}/>
            <div className="min-w-0 flex-1"><strong className="block break-words text-[13px] font-medium text-[#495057]">{option.venue_name}</strong><small className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#878a99]"><MapPin size={13}/> {option.building}</small>
              <small className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#878a99]"><UsersRound size={13}/> {option.capacity.toLocaleString('en-IN')} seats · {option.spare_capacity.toLocaleString('en-IN')} spare</small>
              <small className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#878a99]">{(option.equipment??[]).length?(option.equipment??[]).join(' · '):'Equipment not recorded'}</small>
            </div>{index===0&&!search.trim()&&<span className="quick-venue-best whitespace-nowrap rounded-sm bg-[#e9eaf8] px-1.5 py-0.5 text-[10.5px] font-medium text-[#242873]">Best fit</span>}
          </label>)}
          {!visible.length&&<p className="text-[12.5px] text-[#878a99]">No rooms match this search.</p>}
        </fieldset>
      </>}
      {result&&result.options.length===0&&<div className="grid gap-2 rounded border border-[#e9ebec] p-3.5"><strong className="text-[13px] font-medium text-[#495057]">No conflict-free venue at the existing time.</strong><p className="text-[12.5px] text-[#878a99]">Use proposal logistics if the event timing can change.</p><button type="button" className={ui.btn+' '+ui.btnSecondary} disabled={busy} onClick={onOpen}>View timing alternatives <ArrowRight size={15}/></button></div>}
    </div>
    <footer className="sticky bottom-0 z-[2] flex items-center gap-2 border-t border-[#e9ebec] bg-white px-5 py-3.5 max-[820px]:flex-wrap max-[820px]:px-3.5 max-[820px]:py-3.5">
      <div className="min-w-0 flex-1 max-[540px]:basis-full"><strong className="block break-words text-[12.5px] font-medium text-[#495057]">{chosen?chosen.venue_name:'Select a venue'}</strong><small className="block text-[11px] leading-snug text-[#878a99]">Event date, time and attendance will not change.</small></div>
      <button type="button" className={ui.btn+' '+ui.btnSecondary} onClick={close} disabled={busy}>Cancel</button>
      <button type="button" className={ui.btn+' '+ui.btnPrimary+' max-[540px]:flex-1'} disabled={loading||busy||!chosen||!api.moveVenue} onClick={()=>void confirm()}>{busy?'Moving…':'Confirm venue change'}</button>
    </footer>
  </dialog>
}
