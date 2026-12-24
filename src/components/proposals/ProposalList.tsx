'use client';
import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, RefreshCcw, Search } from 'lucide-react';
import type { AdminApi, EventType, List, ListParams, Proposal, Status } from '@/lib/contracts';
import { statusLabels, typeLabels } from '@/lib/contracts';
import { errorMessage } from '@/lib/api';
import { dateLabel, timeLabel, todayIST, upcomingCursor } from '@/lib/time';

interface ProposalListProps {
  api: AdminApi;
  onOpen: (id: string) => void;
  initialStatus?: Status;
  schedule?: boolean;
  refresh: number;
  scheduleAction?: React.ReactNode;
}
type Sort = 'date:desc' | 'date:asc' | 'capacity:desc' | 'capacity:asc' | 'name:asc' | 'name:desc';
interface Filters {
  search: string;
  status: Status | '';
  type: EventType | '';
  club: string;
  fromDate: string;
  sort: Sort;
  page: number;
}
const PAGE_SIZE = 15;
function defaults(initialStatus: Status | undefined, schedule: boolean): Filters {
  return { search: '', status: schedule ? 'approved' : initialStatus || '', type: '', club: '', fromDate: '', sort: schedule ? 'date:asc' : 'date:desc', page: 1 };
}
const sortOptions: [Sort, string][] = [
  ['date:desc', 'Date: latest first'], ['date:asc', 'Date: earliest first'],
  ['capacity:desc', 'Capacity: highest first'], ['capacity:asc', 'Capacity: lowest first'],
  ['name:asc', 'Name: A-Z'], ['name:desc', 'Name: Z-A']
];
function requestParams(filters: Filters, schedule: boolean): ListParams {
  const [sortField, sortDirection] = filters.sort.split(':') as [NonNullable<ListParams['sortField']>, NonNullable<ListParams['sortDirection']>];
  // Schedule is always upcoming and approved. A user-selected later date can narrow it.
  const start_date = schedule
    ? (filters.fromDate && filters.fromDate > todayIST() ? filters.fromDate : upcomingCursor())
    : (filters.fromDate || undefined);
  return {
    page: filters.page,
    limit: PAGE_SIZE,
    search: filters.search || undefined,
    status: schedule ? 'approved' : (filters.status || undefined),
    type: filters.type || undefined,
    club: filters.club || undefined,
    start_date,
    sortField,
    sortDirection
  };
}

function StatusBadge({ status }: { status: Status }) {
  return <span className={'status-badge status-' + status}><span className="status-dot" aria-hidden="true" />{statusLabels[status]}</span>;
}
function EventTime({ proposal }: { proposal: Proposal }) {
  const date = dateLabel(proposal.start_at);
  const end = dateLabel(proposal.end_at);
  return <div>
    <span>{date}</span>
    <span className="table-subtitle">{timeLabel(proposal.start_at)} - {date !== end ? end + ' ' : ''}{timeLabel(proposal.end_at)} IST</span>
  </div>;
}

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
    let live = true;
    const controller = new AbortController();
    setClubError(false);
    api.options(controller.signal).then(options => {
      if (live && !controller.signal.aborted) setClubs(options);
    }).catch(() => {
      if (live && !controller.signal.aborted) setClubError(true);
    });
    return () => { live = false; controller.abort(); };
  }, [api, refresh, clubRetry]);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setList(null);
    setError('');
    api.list(requestParams(filters, schedule), controller.signal).then(data => {
      if (!live || controller.signal.aborted) return;
      const last = Math.max(1, data.pagination.totalPages);
      if (filters.page > last) {
        setFilters(current => current.page > last ? { ...current, page: last } : current);
        return;
      }
      setList(data);
    }).catch(failure => {
      if (live && !controller.signal.aborted) setError(errorMessage(failure));
    });
    return () => { live = false; controller.abort(); };
  }, [api, filters, schedule, refresh, retry]);

  function change<K extends keyof Omit<Filters, 'page'>>(key: K, value: Filters[K]) {
    setFilters(current => current[key] === value ? current : { ...current, [key]: value, page: 1 });
  }
  function clearFilters() {
    setDraftSearch('');
    // Clear to the current view's default (schedule always stays approved).
    setFilters(defaults(undefined, schedule));
  }
  const hasFilters = !!(draftSearch || filters.type || filters.club || filters.fromDate || (!schedule && filters.status) || filters.sort !== (schedule ? 'date:asc' : 'date:desc'));
  const page = list?.pagination.page ?? filters.page;
  const totalPages = list?.pagination.totalPages ?? 0;
  const rowStart = list?.data.length ? (page - 1) * list.pagination.limit + 1 : 0;
  const rowEnd = list?.data.length ? Math.min(list.pagination.total, rowStart + list.data.length - 1) : 0;

  return (
    <section aria-labelledby="proposal-list-title">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{schedule ? 'Approved events' : 'Review management'}</p>
          <h1 id="proposal-list-title">{schedule ? 'Schedule' : 'Proposals'}</h1>
          <p className="muted">{schedule ? 'Upcoming approved events and their venues, in IST.' : 'Search and review club and chapter event submissions.'}</p>
        </div>
        <div className="page-actions">{scheduleAction}
          <button type="button" className="button button-secondary" onClick={() => setRetry(value => value + 1)} disabled={!list && !error}><RefreshCcw size={17} aria-hidden="true" /> Refresh</button>
        </div>
      </header>

      <section className="panel" aria-label={schedule ? 'Upcoming approved events' : 'Proposal list'}>
        <div className="filters">
          <form onSubmit={event => { event.preventDefault(); change('search', draftSearch.trim()); }}>
            <div className="filter-row primary-filters">
              <label className="search-field fields">
                <span>Search proposals</span>
                <div className="search-input"><Search size={18} aria-hidden="true" />
                <input aria-label="Search proposals"
                  type="search" value={draftSearch} onChange={event => setDraftSearch(event.target.value)}
                  placeholder="Event name or club" maxLength={200}
                /></div>
              </label>
              {!schedule && <label className="fields">
                <span>Status</span>
                <select aria-label="Filter by status" value={filters.status} onChange={event => change('status', event.target.value as Status | '')}>
                  <option value="">All statuses</option>
                  {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>}
              <button type="button" className="button button-secondary" onClick={clearFilters} disabled={!hasFilters}>Clear filters</button>
            </div>
            <details className="advanced-filters">
              <summary>More filters {((filters.type||filters.club||filters.fromDate||filters.sort!==(schedule?'date:asc':'date:desc')))&&<span className="filter-active">Active</span>}</summary>
              <div className="filter-row">
              <label className="fields">
                <span>Event type</span>
                <select aria-label="Filter by event type" value={filters.type} onChange={event => change('type', event.target.value as EventType | '')}>
                  <option value="">All types</option>
                  {Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="fields">
                <span>Club / chapter</span>
                <select aria-label="Filter by club or chapter" value={filters.club} onChange={event => change('club', event.target.value)}>
                  <option value="">All clubs</option>
                  {filters.club && !clubs.includes(filters.club) && <option value={filters.club}>{filters.club}</option>}
                  {clubs.map(club => <option key={club} value={club}>{club}</option>)}
                </select>
              </label>
              <label className="fields">
                <span>From date</span>
                <input type="date" aria-label="Filter from date" value={filters.fromDate} min={schedule ? todayIST() : undefined} onChange={event => change('fromDate', event.target.value)} />
              </label>
              <label className="fields">
                <span>Sort by</span>
                <select aria-label="Sort proposals" value={filters.sort} onChange={event => change('sort', event.target.value as Sort)} disabled={!!filters.search}>
                  {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              </div>
            </details>
          </form>
          {!!filters.search && <p className="muted">Search matches are ranked by relevance.</p>}
          {clubError && <div className="error-state" role="status">
            <AlertCircle size={18} aria-hidden="true" /><span>Club options could not be loaded. Other filters still work.</span>
            <button type="button" className="button button-ghost" onClick={() => setClubRetry(value => value + 1)}>Retry club options</button>
          </div>}
        </div>

        {!list && !error && <div className="loading-state" role="status">Loading {schedule ? 'schedule' : 'proposals'}...</div>}
        {!!error && <div className="error-state" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <div><strong>Could not load {schedule ? 'scheduled events' : 'proposals'}</strong><p>{error}</p></div>
          <button type="button" className="button button-secondary" onClick={() => setRetry(value => value + 1)}>Try again</button>
        </div>}
        {list && <>
          <div className="panel-header table-count" aria-live="polite">
            <h2>{list.pagination.total.toLocaleString('en-IN')} {schedule ? (list.pagination.total === 1 ? 'event' : 'events') : (list.pagination.total === 1 ? 'proposal' : 'proposals')}</h2>
            <span className="muted">Showing {rowStart}-{Math.max(0, rowEnd)} of {list.pagination.total.toLocaleString('en-IN')}</span>
          </div>
          {list.data.length === 0 ? (
            <div className="empty-state">
              {schedule ? <CalendarDays size={30} aria-hidden="true" /> : <ClipboardList size={30} aria-hidden="true" />}
              <strong>{schedule ? 'No upcoming events found' : 'No proposals found'}</strong>
              <p className="muted">{hasFilters ? 'Try another search or adjust your filters.' : (schedule ? 'Upcoming approved events will appear here.' : 'New submissions will appear here.')}</p>
              {hasFilters && <button type="button" className="button button-secondary" onClick={clearFilters}>Clear filters</button>}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">{schedule ? 'Upcoming approved events' : 'Event proposals'}</caption>
                <thead><tr>
                  <th scope="col">Event</th>
                  <th scope="col">Date &amp; time</th>
                  <th scope="col">Venue</th>
                  <th scope="col">Capacity</th>
                  {!schedule && <th scope="col">Status</th>}
                  <th scope="col"><span className="visually-hidden">Open proposal</span></th>
                </tr></thead>
                <tbody>
                  {list.data.map(proposal => <tr key={proposal.id}>
                    <td>
                      <button className="table-title" type="button" onClick={() => onOpen(proposal.id)}>{proposal.event_title}</button>
                      <span className="table-subtitle">{proposal.cc_name}</span>
                      <span className="table-subtitle">{typeLabels[proposal.type]}</span>
                    </td>
                    <td data-label="Date & time"><EventTime proposal={proposal} /></td>
                    <td data-label="Venue">{proposal.preferred_venue || 'Not specified'}</td>
                    <td data-label="Capacity" className="cell-number">{proposal.expected_capacity.toLocaleString('en-IN')}</td>
                    {!schedule && <td data-label="Status"><StatusBadge status={proposal.status} /></td>}
                    <td className="table-action" data-label="Action"><button type="button" className="button button-ghost" onClick={() => onOpen(proposal.id)} aria-label={'Open ' + proposal.event_title}>Review <ArrowUpRight size={15} aria-hidden="true" /></button></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          )}

          <nav className="pagination" aria-label="Proposal pages">
            <span className="muted">{totalPages > 0 ? 'Page ' + page + ' of ' + totalPages : 'No pages'}</span>
            <div className="pagination-controls">
              <button type="button" className="button button-secondary" disabled={page <= 1} onClick={() => setFilters(current => ({ ...current, page: Math.max(1, current.page - 1) }))}><ChevronLeft size={16} aria-hidden="true" /> Previous</button>
              <button type="button" className="button button-secondary" disabled={page >= totalPages} onClick={() => setFilters(current => ({ ...current, page: current.page + 1 }))}>Next <ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </nav>
        </>}
      </section>
    </section>
  );
}
