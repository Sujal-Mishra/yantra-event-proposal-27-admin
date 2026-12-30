'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, CalendarSearch, Check, Clock3, MapPin, UsersRound } from 'lucide-react';
import type { Proposal } from '@/lib/contracts';
import { errorMessage, isAbortError } from '@/lib/api';
import { dateLabel, istInput, timeLabel, todayIST } from '@/lib/time';
import type { ScheduleSuggestion, SuggestionParams, SuggestionResult } from '@/lib/schedulingSuggestions';
import { ui } from '@/lib/ui';
import { Skeleton } from '@/components/Skeleton';

interface Props {
  proposal: Pick<Proposal, 'id' | 'start_at' | 'end_at' | 'expected_capacity'>;
  load: (id: string, params: SuggestionParams, signal?: AbortSignal) => Promise<SuggestionResult>;
  onSelect: (suggestion: ScheduleSuggestion) => void;
  disabled?: boolean;
}
function initialSearchDate(start: string) { const date = istInput(start).slice(0, 10); return date < todayIST() ? todayIST() : date; }
function suggestionKey(item: ScheduleSuggestion) { return `${item.venue_id}:${item.start_at}`; }
function displaySchedule(item: ScheduleSuggestion) {
  const startDate = dateLabel(item.start_at), endDate = dateLabel(item.end_at);
  return `${startDate}, ${timeLabel(item.start_at)} – ${startDate !== endDate ? `${endDate}, ` : ''}${timeLabel(item.end_at)} IST`;
}

export function SchedulingSuggestions({ proposal, load, onSelect, disabled = false }: Props) {
  const [date, setDate] = useState(() => initialSearchDate(proposal.start_at));
  const [days, setDays] = useState(1);
  const [result, setResult] = useState<SuggestionResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const initial = initialSearchDate(proposal.start_at);

  useEffect(() => {
    request.current?.abort(); request.current = null;
    setDate(initial); setDays(1); setResult(null); setError(''); setLoading(false); setSelected(null);
    return () => request.current?.abort();
  }, [proposal.id, proposal.start_at, proposal.end_at, proposal.expected_capacity, initial]);

  function resetSearch() { request.current?.abort(); request.current = null; setResult(null); setError(''); setLoading(false); setSelected(null); }
  async function find() {
    if (disabled || !date) return;
    resetSearch();
    const controller = new AbortController(); request.current = controller; setLoading(true);
    try { const data = await load(proposal.id, { date, days, limit: 8 }, controller.signal); if (!controller.signal.aborted) setResult(data); }
    catch (err) { if (!controller.signal.aborted && !isAbortError(err)) setError(errorMessage(err)); }
    finally { if (!controller.signal.aborted) { request.current = null; setLoading(false); } }
  }

  return <section className="schedule-suggestions grid min-w-0 gap-2.5 rounded border border-[#e9ebec] bg-[#f9fbfc] p-3.5" aria-labelledby="suggestions-title" aria-busy={loading}>
    <div className="flex items-start gap-2">
      <div><h3 id="suggestions-title" className="text-[13px] font-medium leading-snug text-[#495057]">Find a suitable venue</h3><p className="mt-0.5 text-[11.5px] leading-normal text-[#878a99]">Search active rooms for a conflict-free slot with the same duration.</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 max-[540px]:grid-cols-1">
      <label className={ui.label}>Search from (IST)<input className={ui.input + ' min-h-[34px]'} type="date" min={todayIST()} value={date} disabled={disabled} onChange={event => { resetSearch(); setDate(event.target.value); }}/></label>
      <label className={ui.label}>Search period<select className={ui.input + ' min-h-[34px]'} value={days} disabled={disabled} onChange={event => { resetSearch(); setDays(Number(event.target.value)); }}><option value={1}>1 day</option><option value={3}>3 days</option><option value={7}>7 days</option></select></label>
    </div>
    <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' w-full justify-center'} disabled={disabled || loading || !date || date < todayIST()} onClick={() => void find()}>
      <CalendarSearch size={15} aria-hidden="true"/>{loading ? 'Checking availability…' : 'Find available slots'}
    </button>
    {error && <div className={ui.error} role="alert">{error}</div>}
    {loading && <div className="grid gap-2" role="status" aria-label="Checking available slots">
        <span className="sr-only">Checking room capacity, availability and approved bookings…</span>
        {Array.from({length:2},(_,index)=><div key={index} className="grid gap-1.5 rounded border border-[#e9ebec] bg-white p-2.5">
          <Skeleton className="h-3 w-[45%]"/><Skeleton className="h-2.5 w-[55%]"/><Skeleton className="h-2.5 w-[65%]"/><Skeleton className="h-8 w-full rounded"/>
        </div>)}
      </div>}
    {result && <>
      {result.suggestions.length === 0 ? <div className="rounded border border-[#e9ebec] bg-white p-3" role="status">
        <strong className="block text-[12.5px] font-medium text-[#495057]">No suitable slots found</strong><p className="mt-1 text-[11.5px] leading-normal text-[#878a99]">No registered, active venue has both enough capacity and a free confirmed availability window. Try another date or review venue availability.</p>
      </div> : <>
        <p className="text-[12px] font-medium text-[#242873]" role="status">{result.suggestions.length} match{result.suggestions.length === 1 ? '' : 'es'} · Closest to requested time first, then best seat fit</p>
        <ol className="m-0 grid list-none gap-2 p-0">{result.suggestions.map(item => {
          const key = suggestionKey(item), chosen = selected === key;
          return <li key={key} className={'suggestion-card grid gap-1.5 rounded border bg-white p-2.5 text-[12.5px] [overflow-wrap:anywhere] ' + (chosen ? 'is-selected border-[#2e3191] ring-1 ring-[#2e3191]' : 'border-[#e9ebec]')}>
            <strong className="flex items-start gap-1.5 text-[12.5px] font-medium text-[#495057]"><MapPin size={15} className="mt-0.5 shrink-0 text-[#2e3191]" aria-hidden="true"/>{item.venue_name}</strong>
            {item.building && <span className="pl-[22px] text-[11.5px] text-[#878a99]">{item.building}</span>}
            <span className="flex items-start gap-1.5 text-[11.5px] leading-snug text-[#878a99]"><Clock3 size={14} className="mt-0.5 shrink-0" aria-hidden="true"/>{displaySchedule(item)}</span>
            <span className="flex items-start gap-1.5 text-[11.5px] leading-snug text-[#878a99]"><UsersRound size={14} className="mt-0.5 shrink-0" aria-hidden="true"/> {item.capacity.toLocaleString('en-IN')} seats · {proposal.expected_capacity.toLocaleString('en-IN')} expected</span>
            {(item.equipment??[]).length>0&&<span className="pl-[22px] text-[11.5px] leading-snug text-[#878a99]">{(item.equipment??[]).join(' · ')}</span>}
            <ul className="m-0 my-0.5 grid list-disc gap-0.5 pl-4 text-[11px] leading-normal text-[#878a99]">{item.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
            <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' w-full justify-center'} disabled={disabled} onClick={() => { onSelect(item); setSelected(key); }}>{chosen ? <Check size={15} aria-hidden="true"/> : <ArrowDownRight size={15} aria-hidden="true"/>}{chosen ? 'Selected — edit or save' : 'Use this slot'}</button>
          </li>;
        })}</ol>
        <p className="border-t border-[#e9ebec] pt-2 text-[11px] leading-normal text-[#878a99]">Selecting a slot only fills the form. Save logistics to apply it.</p>
      </>}
    </>}
  </section>;
}
