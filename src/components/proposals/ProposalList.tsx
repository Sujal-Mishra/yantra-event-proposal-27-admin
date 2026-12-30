'use client';
import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, RefreshCcw, Search } from 'lucide-react';
import type { AdminApi, EventType, List, ListParams, Proposal, Status } from '@/lib/contracts';
import { statusLabels, typeLabels } from '@/lib/contracts';
import { errorMessage, isAbortError } from '@/lib/api';
import { dateLabel, timeLabel, todayIST, upcomingCursor } from '@/lib/time';
import { ui, statusBadge } from '@/lib/ui';
import { SkeletonTable } from '@/components/Skeleton';

interface ProposalListProps { api: AdminApi; onOpen: (id: string) => void; initialStatus?: Status; schedule?: boolean; refresh: number; scheduleAction?: React.ReactNode }
type Sort = 'date:desc' | 'date:asc' | 'capacity:desc' | 'capacity:asc' | 'name:asc' | 'name:desc';
interface Filters { search: string; status: Status | ''; type: EventType | ''; club: string; fromDate: string; overnight: '' | 'yes' | 'no'; sort: Sort; page: number }
const PAGE_SIZE = 15;
function defaults(initialStatus: Status | undefined, schedule: boolean): Filters {
  return { search: '', status: schedule ? 'approved' : initialStatus || '', type: '', club: '', fromDate: '', overnight: '', sort: schedule ? 'date:asc' : 'date:desc', page: 1 };
}
const sortOptions: [Sort, string][] = [
  ['date:desc', 'Date: latest first'], ['date:asc', 'Date: earliest first'],
  ['capacity:desc', 'Capacity: highest first'], ['capacity:asc', 'Capacity: lowest first'],
  ['name:asc', 'Name: A-Z'], ['name:desc', 'Name: Z-A']
];
function requestParams(filters: Filters, schedule: boolean): ListParams {
  const [sortField, sortDirection] = filters.sort.split(':') as [NonNullable<ListParams['sortField']>, NonNullable<ListParams['sortDirection']>];
  const start_date = schedule ? (filters.fromDate && filters.fromDate > todayIST() ? filters.fromDate : upcomingCursor()) : (filters.fromDate || undefined);
  return { page: filters.page, limit: PAGE_SIZE, search: filters.search || undefined, status: schedule ? 'approved' : (filters.status || undefined), type: filters.type || undefined, club: filters.club || undefined, start_date, is_overnight: filters.overnight || undefined, ...(filters.search ? {} : { sortField, sortDirection }) };
}
function StatusBadge({ status }: { status: Status }) {
  return <span className={'status-badge inline-flex items-center rounded px-2 py-1 text-[11px] font-medium leading-tight whitespace-nowrap ' + (statusBadge[status] || 'bg-[#f3f6f9] text-[#495057]')}>{statusLabels[status]}</span>;
}
function EventTime({ proposal }: { proposal: Proposal }) {
  const date = dateLabel(proposal.start_at), end = dateLabel(proposal.end_at);
  return <div><span>{date}</span><span className="mt-0.5 block text-[11.5px] text-[#878a99]">{timeLabel(proposal.start_at)} - {date !== end ? end + ' ' : ''}{timeLabel(proposal.end_at)} IST</span></div>;
}
const cellLabel = 'max-[820px]:before:mb-0.5 max-[820px]:before:block max-[820px]:before:text-[10px] max-[820px]:before:font-semibold max-[820px]:before:uppercase max-[820px]:before:tracking-[0.03em] max-[820px]:before:text-[#878a99]';

export function ProposalList({ api, onOpen, initialStatus, schedule = false, refresh, scheduleAction }: ProposalListProps) {
  const [filters, setFilters] = useState<Filters>(() => defaults(initialStatus, schedule));
  const [draftSearch, setDraftSearch] = useState('');
  const [clubs, setClubs] = useState<string[]>([]);
  const [clubError, setClubError] = useState(false);
  const [clubRetry, setClubRetry] = useState(0);
  const [list, setList] = useState<List<Proposal> | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const value = draftSearch.trim();
    const timer = window.setTimeout(() => {
      setFilters(current => current.search === value ? current : { ...current, search: value, page: 1 });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftSearch]);

  useEffect(() => {
    let live = true; const controller = new AbortController();
    setClubError(false);
    api.options(controller.signal).then(options => { if (live && !controller.signal.aborted) setClubs(options); })
      .catch(err => { if (live && !controller.signal.aborted && !isAbortError(err)) setClubError(true); });
    return () => { live = false; controller.abort(); };
  }, [api, refresh, clubRetry]);

  useEffect(() => {
    let live = true; const controller = new AbortController();
    setList(null); setError('');
    api.list(requestParams(filters, schedule), controller.signal).then(data => {
      if (!live || controller.signal.aborted) return;
      const last = Math.max(1, data.pagination.totalPages);
      if (filters.page > last) { setFilters(current => current.page > last ? { ...current, page: last } : current); return; }
      setList(data);
    }).catch(failure => { if (live && !controller.signal.aborted && !isAbortError(failure)) setError(errorMessage(failure)); });
    return () => { live = false; controller.abort(); };
  }, [api, filters, schedule, refresh, retry]);

  function change<K extends keyof Omit<Filters, 'page'>>(key: K, value: Filters[K]) {
    setFilters(current => current[key] === value ? current : { ...current, [key]: value, page: 1 });
  }
  function clearFilters() { setDraftSearch(''); setFilters(defaults(initialStatus, schedule)); }
  const searchActive=!!(draftSearch.trim()||filters.search);
  const defaultStatus = schedule ? 'approved' : (initialStatus || '');
  const hasFilters = !!(searchActive || filters.type || filters.club || filters.fromDate || filters.overnight || (!schedule && filters.status !== defaultStatus) || filters.sort !== (schedule ? 'date:asc' : 'date:desc'));
  const page = list?.pagination.page ?? filters.page;
  const totalPages = list?.pagination.totalPages ?? 0;
  const rowStart = list?.data.length ? (page - 1) * list.pagination.limit + 1 : 0;
  const rowEnd = list?.data.length ? Math.min(list.pagination.total, rowStart + list.data.length - 1) : 0;

  return (
    <section aria-labelledby="proposal-list-title">
      <header className={ui.pageHeading}>
        <div>
          <h1 id="proposal-list-title" className={ui.pageTitle}>{schedule ? 'Schedule' : 'Proposals'}</h1>
          <p className={ui.pageSub}>{schedule ? 'Upcoming approved events, in IST.' : 'Search and review event submissions.'}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 max-[540px]:w-full max-[540px]:justify-start">
          {scheduleAction}
          <button type="button" className={ui.btn + ' ' + ui.btnSecondary} onClick={() => setRetry(value => value + 1)} disabled={!list && !error}><RefreshCcw size={14}/> Refresh</button>
        </div>
      </header>

      <section className={ui.card + ' p-5 max-[820px]:p-4'} aria-label={schedule ? 'Upcoming approved events' : 'Proposal list'}>
        <div className="pb-2">
          <form onSubmit={event => { event.preventDefault(); change('search', draftSearch.trim()); }}>
            <div className="grid grid-cols-[minmax(220px,2fr)_minmax(150px,1fr)_auto] items-end gap-3 max-[820px]:grid-cols-1">
              <label className={ui.label + ' gap-1.5'}>
                <span>Search proposals</span>
                <div className="relative flex items-center">
                  <Search size={15} className="pointer-events-none absolute left-3 text-[#878a99]" aria-hidden="true"/>
                  <input aria-label="Search proposals" type="search" value={draftSearch} onChange={event => setDraftSearch(event.target.value)} placeholder="Event name or club" maxLength={200} className={ui.input + ' pl-9'}/>
                </div>
              </label>
              {!schedule && <label className={ui.label}>
                <span>Status</span>
                <select aria-label="Filter by status" className={ui.input} value={filters.status} onChange={event => change('status', event.target.value as Status | '')}>
                  <option value="">All statuses</option>
                  {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>}
              <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' min-h-[36px] max-[820px]:justify-self-start'} onClick={clearFilters} disabled={!hasFilters}>Clear filters</button>
            </div>
            <details className="mt-3 border-t border-[#eff2f7] pt-2.5">
              <summary className="w-fit cursor-pointer py-1 text-[12.5px] font-medium text-[#2e3191] hover:text-[#2e3191]">More filters {((filters.type||filters.club||filters.fromDate||filters.overnight||filters.sort!==(schedule?'date:asc':'date:desc')))&&<span className="ml-1.5 rounded-sm bg-[#e9eaf8] px-1.5 py-0.5 text-[10.5px] font-medium text-[#242873]">Active</span>}</summary>
              <div className="mt-2.5 flex flex-wrap items-end gap-3">
                <label className={ui.label}><span>Event type</span><select aria-label="Filter by event type" className={ui.input} value={filters.type} onChange={event => change('type', event.target.value as EventType | '')}><option value="">All types</option>{Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                <label className={ui.label}><span>Club / chapter</span><select aria-label="Filter by club or chapter" className={ui.input} value={filters.club} onChange={event => change('club', event.target.value)}><option value="">All clubs</option>{filters.club && !clubs.includes(filters.club) && <option value={filters.club}>{filters.club}</option>}{clubs.map(club => <option key={club} value={club}>{club}</option>)}</select></label>
                <label className={ui.label}><span>From date</span><input type="date" aria-label="Filter from date" className={ui.input} value={filters.fromDate} min={schedule ? todayIST() : undefined} onChange={event => change('fromDate', event.target.value)} /></label>
                <label className={ui.label}><span>Overnight</span><select aria-label="Filter by overnight status" className={ui.input} value={filters.overnight} onChange={event => change('overnight', event.target.value as Filters['overnight'])}><option value="">All</option><option value="yes">Overnight</option><option value="no">Same day</option></select></label>
                <label className={ui.label}><span>Sort by</span><select aria-label="Sort proposals" className={ui.input} value={filters.sort} onChange={event => change('sort', event.target.value as Sort)} disabled={searchActive}>{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              </div>
            </details>
          </form>
          {clubError && <div className={ui.error + ' mt-3 flex flex-wrap items-center gap-2'} role="status"><AlertCircle size={16} className="shrink-0"/><span>Club options could not be loaded. Other filters still work.</span><button type="button" className={ui.btn + ' ' + ui.btnGhost} onClick={() => setClubRetry(value => value + 1)}>Retry club options</button></div>}
        </div>

        {!list && !error && <div className="mt-3"><SkeletonTable rows={6} label={schedule ? 'Loading schedule' : 'Loading proposals'}/></div>}
        {!!error && <div className={ui.error + ' flex flex-wrap items-center gap-3'} role="alert"><AlertCircle size={20} className="shrink-0"/><div className="flex-1"><strong className="block text-[13px] font-medium">Could not load {schedule ? 'scheduled events' : 'proposals'}</strong><p className="mt-0.5 text-[12px]">{error}</p></div><button type="button" className={ui.btn + ' ' + ui.btnSecondary} onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
        {list && <>
          <div className="mb-2.5 mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#eff2f7] pt-3" aria-live="polite">
            <h2 className="text-[13.5px] font-medium text-[#495057]">{list.pagination.total.toLocaleString('en-IN')} {schedule ? (list.pagination.total === 1 ? 'event' : 'events') : (list.pagination.total === 1 ? 'proposal' : 'proposals')}</h2>
            <div className="grid gap-0.5 text-right"><span className="text-[12px] text-[#878a99]">Showing {rowStart}-{Math.max(0, rowEnd)} of {list.pagination.total.toLocaleString('en-IN')}</span>{filters.search&&<span className="text-[11px] text-[#878a99]">Relevance-ranked search across all matching proposals.</span>}</div>
          </div>
          {list.data.length === 0 ? (
            <div className={ui.empty}>
              {schedule ? <CalendarDays size={22} className="text-[#adb5bd]"/> : <ClipboardList size={22} className="text-[#adb5bd]"/>}
              <strong className="text-[13px] font-medium text-[#495057]">{schedule ? 'No upcoming events found' : 'No proposals found'}</strong>
              <p>{hasFilters ? 'Try another search or adjust your filters.' : (schedule ? 'Upcoming approved events will appear here.' : 'New submissions will appear here.')}</p>
              {hasFilters && <button type="button" className={ui.btn + ' ' + ui.btnSecondary} onClick={clearFilters}>Clear filters</button>}
            </div>
          ) : (
            <div className="overflow-x-auto max-[820px]:overflow-visible">
              <table className="data-table w-full min-w-[680px] border-collapse text-[13px] leading-normal text-[#495057] max-[820px]:block max-[820px]:min-w-0">
                <caption className="sr-only">{schedule ? 'Upcoming approved events' : 'Event proposals'}</caption>
                <thead className="max-[820px]:hidden"><tr>
                  <th className={ui.th}>Event</th><th className={ui.th}>Schedule</th><th className={ui.th}>Venue</th><th className={ui.th}>Capacity</th>{!schedule && <th className={ui.th}>Status</th>}<th className={ui.th}><span className="sr-only">Open proposal</span></th>
                </tr></thead>
                <tbody className="max-[820px]:grid max-[820px]:gap-2.5">
                  {list.data.map(proposal => <tr key={proposal.id} className="hover:bg-[#f9fbfc] max-[820px]:grid max-[820px]:grid-cols-3 max-[820px]:gap-x-2.5 max-[820px]:gap-y-2 max-[820px]:rounded max-[820px]:border max-[820px]:border-[#e9ebec] max-[820px]:bg-white max-[820px]:p-3 max-[820px]:shadow-[0_1px_2px_rgba(56,65,74,0.08)]">
                    <td className="border-t border-[#e9ebec] px-3 py-2.5 align-middle max-w-[380px] [overflow-wrap:anywhere] max-[820px]:col-span-full max-[820px]:block max-[820px]:max-w-none max-[820px]:border-0 max-[820px]:p-0 max-[820px]:pb-0.5">
                      <button className="block border-0 bg-transparent p-0 text-left text-[13px] font-medium text-[#495057] hover:text-[#2e3191] max-[820px]:text-[13px]" type="button" onClick={() => onOpen(proposal.id)}>{proposal.event_title}</button>
                      <span className="mt-0.5 block text-[11.5px] text-[#878a99] max-[820px]:text-[11px]">{proposal.cc_name} · {typeLabels[proposal.type]}</span>
                    </td>
                    <td data-label="Schedule" className={'border-t border-[#e9ebec] px-3 py-2.5 align-middle max-[820px]:block max-[820px]:border-0 max-[820px]:p-0 max-[820px]:text-[12px] ' + cellLabel + ' max-[820px]:before:content-[attr(data-label)]'}><EventTime proposal={proposal}/></td>
                    <td data-label="Venue" className={'border-t border-[#e9ebec] px-3 py-2.5 align-middle max-[820px]:block max-[820px]:border-0 max-[820px]:p-0 max-[820px]:text-[12px] [overflow-wrap:anywhere] ' + cellLabel + ' max-[820px]:before:content-[attr(data-label)]'}>{proposal.preferred_venue || 'Not specified'}</td>
                    <td data-label="Capacity" className={'cell-number border-t border-[#e9ebec] px-3 py-2.5 align-middle whitespace-nowrap tabular-nums max-[820px]:block max-[820px]:border-0 max-[820px]:p-0 max-[820px]:text-[12px] ' + cellLabel + ' max-[820px]:before:content-[attr(data-label)]'}>{proposal.expected_capacity.toLocaleString('en-IN')}</td>
                    {!schedule && <td data-label="Status" className={'border-t border-[#e9ebec] px-3 py-2.5 align-middle max-[820px]:block max-[820px]:border-0 max-[820px]:p-0 max-[820px]:text-[12px] ' + cellLabel + ' max-[820px]:before:content-[attr(data-label)]'}><StatusBadge status={proposal.status} /></td>}
                    <td className="table-action border-t border-[#e9ebec] px-3 py-2.5 text-right align-middle max-[820px]:col-start-2 max-[820px]:col-end-4 max-[820px]:block max-[820px]:self-end max-[820px]:border-0 max-[820px]:p-0 max-[820px]:text-right"><button type="button" className={ui.btn + ' ' + ui.btnGhost + ' min-h-[28px] px-1.5 py-0.5 text-[12px] max-[820px]:justify-end'} onClick={() => onOpen(proposal.id)} aria-label={'Open ' + proposal.event_title}>Open <ArrowUpRight size={14} aria-hidden="true"/></button></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          )}
          <nav className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#878a99]" aria-label="Proposal pages">
            <span>{totalPages > 0 ? 'Page ' + page + ' of ' + totalPages : 'No pages'}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' min-h-[32px] px-2 py-1 text-[12px]'} disabled={page <= 1} onClick={() => setFilters(current => ({ ...current, page: Math.max(1, current.page - 1) }))}><ChevronLeft size={15} aria-hidden="true"/> Previous</button>
              <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' min-h-[32px] px-2 py-1 text-[12px]'} disabled={page >= totalPages} onClick={() => setFilters(current => ({ ...current, page: current.page + 1 }))}>Next <ChevronRight size={15} aria-hidden="true"/></button>
            </div>
          </nav>
        </>}
      </section>
    </section>
  );
}
