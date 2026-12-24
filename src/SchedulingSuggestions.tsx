import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, CalendarSearch, Check, Clock3, MapPin, UsersRound } from 'lucide-react';
import type { Proposal } from './contracts';
import { errorMessage } from './api';
import { dateLabel, istInput, timeLabel, todayIST } from './time';
import type { ScheduleSuggestion, SuggestionParams, SuggestionResult } from './schedulingSuggestions';
import './schedulingSuggestions.css';

interface Props {
  proposal: Pick<Proposal, 'id' | 'start_at' | 'end_at' | 'expected_capacity'>;
  load: (id: string, params: SuggestionParams, signal?: AbortSignal) => Promise<SuggestionResult>;
  onSelect: (suggestion: ScheduleSuggestion) => void;
  disabled?: boolean;
}

function initialSearchDate(start: string) {
  const date = istInput(start).slice(0, 10);
  return date < todayIST() ? todayIST() : date;
}
function suggestionKey(item: ScheduleSuggestion) {
  return `${item.venue_id}:${item.start_at}`;
}
function displaySchedule(item: ScheduleSuggestion) {
  const startDate = dateLabel(item.start_at);
  const endDate = dateLabel(item.end_at);
  return `${startDate}, ${timeLabel(item.start_at)} – ${startDate!==endDate ? `${endDate}, ` : ''}${timeLabel(item.end_at)} IST`;
}

/** Suggestions are loaded on demand and only populate the logistics draft.
 * No writes originate here, and the server validates again on Save. */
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
    request.current?.abort();
    request.current = null;
    setDate(initial);
    setDays(1);
    setResult(null);
    setError('');
    setLoading(false);
    setSelected(null);
    return () => request.current?.abort();
  }, [proposal.id, proposal.start_at, proposal.end_at, proposal.expected_capacity, initial]);

  function resetSearch() {
    request.current?.abort();
    request.current = null;
    setResult(null);
    setError('');
    setLoading(false);
    setSelected(null);
  }

  async function find() {
    if (disabled || !date) return;
    resetSearch();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const data = await load(proposal.id, { date, days, limit: 8 }, controller.signal);
      if (!controller.signal.aborted) setResult(data);
    } catch (err) {
      if (!controller.signal.aborted) setError(errorMessage(err));
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  return <section className="schedule-suggestions" aria-labelledby="suggestions-title" aria-busy={loading}>
    <div className="suggestions-heading">
      <CalendarSearch size={20} aria-hidden="true"/>
      <div><h3 id="suggestions-title">Find a suitable venue</h3><p>Keep the event duration and attendance. Search registered venue availability for a conflict-free slot.</p></div>
    </div>
    <div className="suggestions-query">
      <label>Search from (IST)<input type="date" min={todayIST()} value={date} disabled={disabled} onChange={event=>{resetSearch();setDate(event.target.value);}}/></label>
      <label>Search period<select value={days} disabled={disabled} onChange={event=>{resetSearch();setDays(Number(event.target.value));}}>
        <option value={1}>1 day</option><option value={3}>3 days</option><option value={7}>7 days</option>
      </select></label>
    </div>
    <button type="button" className="button button-secondary suggestions-search" disabled={disabled || loading || !date || date < todayIST()} onClick={()=>void find()}>
      <CalendarSearch size={17} aria-hidden="true"/>{loading?'Checking availability…':'Find available slots'}
    </button>
    {error&&<div className="error-state" role="alert">{error}</div>}
    {loading&&<p className="muted" role="status">Checking room capacity, availability and approved bookings…</p>}
    {result&&<>
      {result.suggestions.length===0?<div className="suggestions-empty" role="status">
        <strong>No suitable slots found</strong><p>No registered, active venue has both enough capacity and a free confirmed availability window. Try another date or review venue availability.</p>
      </div>:<>
        <p className="suggestions-summary" role="status">{result.suggestions.length} match{result.suggestions.length===1?'':'es'} · Best fit first</p>
        <ol className="suggestions-list">{result.suggestions.map(item=>{
          const key=suggestionKey(item);
          const chosen=selected===key;
          return <li key={key} className={'suggestion-card'+(chosen?' is-selected':'')}>
            <strong><MapPin size={16} aria-hidden="true"/>{item.venue_name}</strong>
            {item.building&&<span className="suggestion-building">{item.building}</span>}
            <span className="suggestion-detail"><Clock3 size={15} aria-hidden="true"/>{displaySchedule(item)}</span>
            <span className="suggestion-detail"><UsersRound size={15} aria-hidden="true"/> {item.capacity.toLocaleString('en-IN')} seats · {proposal.expected_capacity.toLocaleString('en-IN')} expected</span>
            <ul className="suggestion-reasons">{item.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>
            <button type="button" className="button button-secondary" disabled={disabled} onClick={()=>{onSelect(item);setSelected(key);}}>{chosen?<Check size={16} aria-hidden="true"/>:<ArrowDownRight size={16} aria-hidden="true"/>}{chosen?'Selected — edit or save':'Use this slot'}</button>
          </li>;
        })}</ol>
        <p className="suggestions-footnote">Selecting a slot only fills the logistics form. Save logistics to update the proposal; only approved events reserve a room. The server checks again on save and approval.</p>
      </>}
    </>}
  </section>;
}
