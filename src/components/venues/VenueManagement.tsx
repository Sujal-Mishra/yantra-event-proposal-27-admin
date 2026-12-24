'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, CalendarClock, Check, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import type { AdminApi } from '@/lib/contracts';
import { errorMessage } from '@/lib/api';
import { inputToIso, istInput, todayIST } from '@/lib/time';
import type { VenueInput, VenueRecord, VenueRegistryDay, VenueWindowInput } from '@/lib/venueRegistry';
import { ui } from '@/lib/ui';

type WindowForm = { key: number; start: string; end: string };
type VenueForm = { id: string; name: string; building: string; capacity: string; equipment: string; active: boolean; revision?: string };
const emptyVenue = (): VenueForm => ({ id: crypto.randomUUID(), name: '', building: '', capacity: '', equipment: '', active: true });
const toForm = (v: VenueRecord): VenueForm => ({ id: v.id, name: v.name, building: v.building, capacity: String(v.capacity), equipment: v.equipment.join('\n'), active: v.active, revision: v.updated_at });
const formatCount = (n: number) => n.toLocaleString('en-IN');

export function VenueManagement({ api, onGuardChange, onChanged }: { api: AdminApi; onGuardChange: (value: { dirty: boolean; busy: boolean }) => void; onChanged: () => void }) {
  const [date, setDate] = useState(todayIST);
  const [data, setData] = useState<VenueRegistryDay | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<VenueForm | null>(null);
  const [windows, setWindows] = useState<WindowForm[]>([]);
  const [metadataDirty, setMetadataDirty] = useState(false), [availabilityDirty, setAvailabilityDirty] = useState(false);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [editorRequest, setEditorRequest] = useState(0);
  const editorRef = useRef<HTMLElement | null>(null);
  const editorHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const returnFocusRef = useRef<string | null>(null);
  const sequence = useRef(0), operation = useRef(false), mounted = useRef(true);
  const dirty = metadataDirty || availabilityDirty;
  const selected = data?.venues.find(v => v.id === selectedId);
  const canDiscard = () => !operation.current && (!dirty || window.confirm('Discard unsaved venue changes?'));
  function setSelection(v: VenueRecord | null) {
    setSelectedId(v?.id ?? null);
    setForm(v ? toForm(v) : null);
    setWindows(v?.availability.map(w => ({ key: ++sequence.current, start: istInput(w.start_at), end: istInput(w.end_at) })) ?? []);
    setMetadataDirty(false); setAvailabilityDirty(false);
  }
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    if (!api.venues) { setError('Venue registry service is unavailable.'); setLoading(false); return; }
    api.venues(date, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setData(result);
      const previous = result.venues.find(v => v.id === selectedRef.current);
      setSelection(previous ?? null);
    }).catch(err => { if (!controller.signal.aborted) setError(errorMessage(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, date, revision]);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => { onGuardChange({ dirty, busy }); return () => onGuardChange({ dirty: false, busy: false }); }, [dirty, busy, onGuardChange]);
  useEffect(() => {
    if (!editorRequest) return;
    editorHeadingRef.current?.focus({ preventScroll: true });
    editorRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, [editorRequest]);
  function edit(v: VenueRecord, trigger: HTMLButtonElement) {
    if (!canDiscard()) return;
    returnFocusRef.current = trigger.id; setNotice(''); setError(''); setSelection(v); setEditorRequest(n => n + 1);
  }
  function add(trigger: HTMLButtonElement) {
    if (!canDiscard()) return;
    returnFocusRef.current = trigger.id; setNotice(''); setError(''); setSelection(null);
    setForm(emptyVenue()); setMetadataDirty(true); setEditorRequest(n => n + 1);
  }
  function closeEditor() {
    if (!canDiscard()) return;
    setSelection(null); setNotice(''); setError('');
    const triggerId = returnFocusRef.current;
    requestAnimationFrame(() => {
      const trigger = (triggerId ? document.getElementById(triggerId) : null) ?? document.getElementById('registry-add-venue');
      if (trigger) { trigger.focus({ preventScroll: true }); trigger.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
    });
  }
  function update<K extends keyof VenueForm>(key: K, value: VenueForm[K]) { setForm(current => current ? { ...current, [key]: value } : current); setMetadataDirty(true); }
  async function perform(action: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError(''); setNotice('');
    try { await action(); } catch (err) { if (mounted.current) setError(errorMessage(err)); }
    finally { operation.current = false; if (mounted.current) setBusy(false); }
  }
  function saveMetadata(e: FormEvent) {
    e.preventDefault();
    if (!form || !api.saveVenue || availabilityDirty) return;
    const capacity = Number(form.capacity);
    if (!form.name.trim() || !form.building.trim() || !Number.isInteger(capacity) || capacity < 1 || capacity > 2147483647) { setError('Enter a venue name, building and valid positive seating capacity.'); return; }
    const equipment = form.equipment.split('\n').map(line => line.trim()).filter(Boolean);
    if (equipment.length > 50 || equipment.some(item => item.length > 120)) { setError('Use at most 50 equipment items, one per line, each up to 120 characters.'); return; }
    const body: VenueInput = { name: form.name.trim(), building: form.building.trim(), capacity, equipment, active: form.active, ...(form.revision ? { expected_updated_at: form.revision } : {}) };
    void perform(async () => {
      const saved = await api.saveVenue!(form.id, body);
      if (!mounted.current) return;
      setSelectedId(saved.id); selectedRef.current = saved.id; setMetadataDirty(false); setNotice('Venue saved.'); setRevision(n => n + 1); onChanged();
    });
  }
  function saveAvailability(e: FormEvent) {
    e.preventDefault();
    if (!selected || !api.saveVenueAvailability || metadataDirty) return;
    let payload: VenueWindowInput[];
    try {
      payload = windows.map(w => ({ start_at: inputToIso(w.start), end_at: inputToIso(w.end) }));
      if (payload.some(w => Date.parse(w.end_at) <= Date.parse(w.start_at))) throw new Error('Each end time must follow its start time.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Choose valid IST times.'); return; }
    void perform(async () => {
      await api.saveVenueAvailability!(selected.id, date, payload, selected.updated_at);
      if (!mounted.current) return;
      setAvailabilityDirty(false); setNotice('Availability saved.'); setRevision(n => n + 1); onChanged();
    });
  }
  function changeDate(value: string) { if (!value || value === date || !canDiscard()) return; setNotice(''); setDate(value); }
  const visible = (data?.venues ?? []).filter(v => [v.name, v.building, ...v.equipment].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const sectionHead = 'flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ebec] pb-3 mb-4';

  return <section className="venue-registry grid min-w-0 gap-4">
    <header className={ui.pageHeading + ' mb-0'}>
      <div><h1 className={ui.pageTitle}>Venue management</h1><p className={ui.pageSub}>Rooms, seating capacity and opening hours in IST.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={ui.btn + ' ' + ui.btnSecondary} type="button" disabled={busy || loading} onClick={() => { if (canDiscard()) { setNotice(''); setRevision(n => n + 1); } }}><RefreshCw size={14}/> Refresh</button>
        <button id="registry-add-venue" className={ui.btn + ' ' + ui.btnPrimary} type="button" disabled={busy || loading || !data || !api.saveVenue} aria-controls="registry-editor" aria-expanded={!!form && !selectedId} onClick={e => add(e.currentTarget)}><Plus size={15}/> Add venue</button>
      </div>
    </header>
    <div className="flex items-start gap-2 rounded border border-[#bfc5e8] bg-[#e9eaf8] px-3 py-2.5 text-[12px] leading-normal text-[#252973]"><CalendarClock size={16} className="mt-0.5 shrink-0 text-[#2e3191]"/><span>Smart scheduling only uses explicitly configured opening hours.</span></div>
    {!form && error && <div className={ui.error} role="alert">{error}</div>}
    {!form && notice && <div className="flex items-center gap-2 rounded border border-[#bfc5e8] bg-[#e9eaf8] px-3 py-2.5 text-[12px] text-[#252973]" role="status"><Check size={16} className="text-[#2e3191]"/>{notice}</div>}
    {form && <section ref={editorRef} id="registry-editor" className="scroll-mt-[86px] rounded bg-white p-5 shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:p-4" aria-labelledby="registry-edit-title" aria-busy={loading || busy}>
      <header className={sectionHead}><div><h2 id="registry-edit-title" tabIndex={-1} ref={editorHeadingRef} className={ui.panelTitle + ' outline-none'}>{form.revision ? 'Edit ' + form.name : 'Add a venue'}</h2><p className={ui.panelSub}>Archived rooms cannot receive new bookings.</p></div><button type="button" className={ui.btn + ' ' + ui.btnSecondary} disabled={busy || loading} onClick={closeEditor}>Close</button></header>
      {error && <div className={ui.error + ' mb-3'} role="alert">{error}</div>}
      {notice && <div className="mb-3 flex items-center gap-2 rounded border border-[#bfc5e8] bg-[#e9eaf8] px-3 py-2.5 text-[12px] text-[#252973]" role="status"><Check size={16} className="text-[#2e3191]"/>{notice}</div>}
      <form className="grid gap-3" onSubmit={saveMetadata}>
        <div className="grid grid-cols-2 gap-3 max-[820px]:grid-cols-1">
          <label className={ui.label}>Venue name<input className={ui.input} required maxLength={160} disabled={busy || loading || !data || availabilityDirty} value={form.name} onChange={e => update('name', e.target.value)}/></label>
          <label className={ui.label}>Building / location<input className={ui.input} required maxLength={160} disabled={busy || loading || !data || availabilityDirty} value={form.building} onChange={e => update('building', e.target.value)}/></label>
          <label className={ui.label}>Actual seating capacity<input className={ui.input} type="number" min="1" max="2147483647" step="1" required disabled={busy || loading || !data || availabilityDirty} value={form.capacity} onChange={e => update('capacity', e.target.value)}/></label>
          <label className={ui.label}>Registry status<select className={ui.input} value={form.active ? 'active' : 'archived'} disabled={busy || loading || !data || availabilityDirty} onChange={e => update('active', e.target.value === 'active')}><option value="active">Active</option><option value="archived">Archived</option></select></label>
        </div>
        <label className={ui.label}>Equipment (one item per line)<textarea className={ui.textarea} rows={4} value={form.equipment} disabled={busy || loading || !data || availabilityDirty} onChange={e => update('equipment', e.target.value)}/></label>
        <button type="submit" className={ui.btn + ' ' + ui.btnPrimary + ' justify-self-start'} disabled={busy || loading || !data || !metadataDirty || availabilityDirty || !api.saveVenue}>{busy ? 'Saving…' : 'Save venue details'}</button>
      </form>
      {selected && <div className="mt-[18px] border-t border-[#e9ebec] pt-4"><h3 className="mb-1 text-[13.5px] font-medium text-[#495057]">Opening hours · {date}</h3><label className={ui.label + ' my-2.5 max-w-[280px]'}>Opening hours date (IST)<input className={ui.input} type="date" value={date} onChange={e => changeDate(e.target.value)} disabled={busy || loading}/></label><p className="mb-3 text-[11.5px] leading-normal text-[#878a99]">Define non-overlapping ranges for this IST date. Existing approved bookings must be covered.</p>
        <form onSubmit={saveAvailability} className="grid gap-3">
          {windows.length === 0 && <p className="text-[12px] text-[#878a99]">No bookable hours are configured for this date.</p>}
          {windows.map((w, i) => <div key={w.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2.5 rounded border border-[#eff2f7] bg-[#f9fbfc] p-2.5 max-[820px]:grid-cols-1">
            <label className={ui.label}>Interval {i + 1} start (IST)<input className={ui.input} type="datetime-local" required value={w.start} disabled={busy || loading || !data || metadataDirty} onChange={e => { setWindows(rows => rows.map(row => row.key === w.key ? { ...row, start: e.target.value } : row)); setAvailabilityDirty(true); }}/></label>
            <label className={ui.label}>Interval {i + 1} end (IST)<input className={ui.input} type="datetime-local" required value={w.end} disabled={busy || loading || !data || metadataDirty} onChange={e => { setWindows(rows => rows.map(row => row.key === w.key ? { ...row, end: e.target.value } : row)); setAvailabilityDirty(true); }}/></label>
            <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' max-[820px]:justify-self-start'} aria-label={'Remove interval ' + (i + 1)} disabled={busy || loading || !data || metadataDirty} onClick={() => { setWindows(rows => rows.filter(row => row.key !== w.key)); setAvailabilityDirty(true); }}><Trash2 size={15}/></button>
          </div>)}
          <div className="flex flex-wrap items-center gap-2"><button type="button" className={ui.btn + ' ' + ui.btnSecondary} disabled={busy || loading || !data || metadataDirty || windows.length >= 48} onClick={() => { setWindows(rows => [...rows, { key: ++sequence.current, start: '', end: '' }]); setAvailabilityDirty(true); }}><Plus size={15}/> Add interval</button><button type="submit" className={ui.btn + ' ' + ui.btnPrimary} disabled={busy || loading || !data || metadataDirty || !availabilityDirty || !api.saveVenueAvailability}>Save availability</button></div>
        </form>
      </div>}
    </section>}
    <section className="rounded bg-white p-5 shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:p-4">
      <header className={sectionHead}><div><h2 className={ui.panelTitle}>Venue directory</h2><p className={ui.panelSub}>{data ? formatCount(data.venues.length) + ' registered · ' + formatCount(data.venues.filter(v => v.active).length) + ' active' : 'Rooms added by administrators'}</p></div></header>
      <div className="mb-4 grid grid-cols-2 gap-3 max-[820px]:grid-cols-1"><label className={ui.label}>Search venues<input className={ui.input} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, building or equipment"/></label><label className={ui.label}>Availability date (IST)<input className={ui.input} type="date" value={date} onChange={e => changeDate(e.target.value)} disabled={busy || loading}/></label></div>
      {loading ? <p className="text-[12.5px] text-[#878a99]" role="status">Loading venue records…</p> : data && visible.length === 0 ? <div className={ui.empty}><Building2 size={22} className="text-[#adb5bd]"/><strong className="text-[13px] font-medium text-[#495057]">{data.venues.length ? 'No matching venues' : 'No venues registered yet'}</strong><p>{data.venues.length ? 'Try another search.' : 'Add a confirmed campus venue to start planning.'}</p></div> :
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3.5">{visible.map(v => <article className={'flex min-w-0 flex-col gap-2 rounded border bg-white p-4 shadow-[0_1px_2px_rgba(56,65,74,0.08)] max-[820px]:p-3.5 ' + (selectedId === v.id ? 'selected border-[#2e3191] ring-1 ring-[#2e3191]' : 'border-[#e9ebec]')} key={v.id}>
          <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><h3 className="break-words text-[13.5px] font-medium text-[#495057]">{v.name}</h3><p className="mt-0.5 break-words text-[11.5px] text-[#878a99]">{v.building}</p></div><span className={'status-badge inline-flex items-center rounded px-2 py-1 text-[11px] font-medium leading-tight whitespace-nowrap ' + (v.active ? 'bg-[#e9eaf8] text-[#242873]' : 'bg-[#fde8e4] text-[#cc563d]')}>{v.active ? 'Active' : 'Archived'}</span></div>
          <div className="flex items-center gap-1.5 text-[12.5px] text-[#495057]"><Users size={14} className="text-[#878a99]"/><strong className="font-medium">{formatCount(v.capacity)}</strong> seats</div>
          <p className="m-0 break-words text-[11.5px] leading-normal text-[#878a99]">{v.equipment.length ? v.equipment.join(' · ') : 'No equipment listed'}</p>
          <p className="m-0 break-words text-[11.5px] leading-normal text-[#878a99]">{v.availability.length ? formatCount(v.availability.length) + ' availability interval(s)' : 'No opening hours on selected date'}</p>
          <button id={'registry-manage-' + v.id} type="button" className={ui.btn + ' ' + ui.btnSecondary + ' mt-1 min-h-[30px] self-start text-[12px]'} disabled={busy || loading} aria-label={'Manage ' + v.name} aria-controls="registry-editor" aria-expanded={selectedId === v.id && !!form} onClick={e => edit(v, e.currentTarget)}>Manage venue</button>
        </article>)}</div>}
    </section>
  </section>;
}
