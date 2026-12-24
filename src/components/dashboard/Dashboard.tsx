'use client';
import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, ClipboardList, Clock3, Hourglass, RefreshCcw, XCircle } from 'lucide-react';
import type { AdminApi, Proposal, Status } from '@/lib/contracts';
import { statusLabels, typeLabels } from '@/lib/contracts';
import { dateLabel, timeLabel, upcomingCursor } from '@/lib/time';
import { errorMessage } from '@/lib/api';

interface DashboardProps {
  api: AdminApi;
  onOpen: (id: string) => void;
  onBrowse: (status?: Status) => void;
  onSchedule: () => void;
  refresh: number;
}
interface Counts {
  total: number;
  pending: number;
  under_consideration: number;
  approved: number;
  rejected: number;
}
interface DashboardData {
  counts: Counts;
  pending: Proposal[];
  upcoming: Proposal[];
  upcomingCount: number;
}
type DashboardState = { kind: 'loading' } |
  { kind: 'error'; message: string } |
  { kind: 'ready'; data: DashboardData };

const number = (value: number) => value.toLocaleString('en-IN');

function QueueRow({ proposal, onOpen, schedule = false }: {
  proposal: Proposal;
  onOpen: (id: string) => void;
  schedule?: boolean;
}) {
  return (
    <li>
      <button type="button" className="queue-row" onClick={() => onOpen(proposal.id)}>
        {schedule && <span className="schedule-date" aria-hidden="true"><CalendarDays size={20} /></span>}
        <span className="queue-main">
          <strong>{proposal.event_title}</strong>
          <span className="muted">{proposal.cc_name} <span aria-hidden="true">&middot;</span> {typeLabels[proposal.type]}</span>
          {schedule && <span className="muted">{proposal.preferred_venue} <span aria-hidden="true">&middot;</span> {timeLabel(proposal.start_at)} IST</span>}
        </span>
        <span className="queue-meta">
          <span>{dateLabel(proposal.start_at)}</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

export function Dashboard({ api, onOpen, onBrowse, onSchedule, refresh }: DashboardProps) {
  const [state, setState] = useState<DashboardState>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const signal = controller.signal;
    setState({ kind: 'loading' });

    // Counts are the server totals, never the number of rows on the current page.
    const count = (status?: Status) => api.list({ page: 1, limit: 1, ...(status ? { status } : {}) }, signal);
    Promise.all([
      count(),
      api.list({ page: 1, limit: 4, status: 'pending', sortField: 'date', sortDirection: 'asc' }, signal),
      count('under_consideration'),
      count('approved'),
      count('rejected'),
      api.list({ page: 1, limit: 4, status: 'approved', start_date: upcomingCursor(), sortField: 'date', sortDirection: 'asc' }, signal)
    ]).then(([total, pending, underConsideration, approved, rejected, upcoming]) => {
      if (!live || signal.aborted) return;
      setState({
        kind: 'ready',
        data: {
          counts: {
            total: total.pagination.total,
            pending: pending.pagination.total,
            under_consideration: underConsideration.pagination.total,
            approved: approved.pagination.total,
            rejected: rejected.pagination.total
          },
          pending: pending.data,
          upcoming: upcoming.data,
          upcomingCount: upcoming.pagination.total
        }
      });
    }).catch(error => {
      if (!live || signal.aborted) return;
      setState({ kind: 'error', message: errorMessage(error) });
    });
    return () => { live = false; controller.abort(); };
  }, [api, refresh, retry]);

  const statCards = [
    { key: 'total' as const, label: 'Total proposals', Icon: ClipboardList, meta: 'All submissions' },
    { key: 'pending' as const, label: statusLabels.pending, Icon: Clock3, meta: 'Awaiting a decision' },
    { key: 'under_consideration' as const, label: statusLabels.under_consideration, Icon: Hourglass, meta: 'In review' },
    { key: 'approved' as const, label: statusLabels.approved, Icon: CheckCircle2, meta: 'Approved for Yantra' },
    { key: 'rejected' as const, label: statusLabels.rejected, Icon: XCircle, meta: 'Not approved' }
  ];

  return (
    <section aria-labelledby="dashboard-title">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Proposal management</p>
          <h1 id="dashboard-title">Overview</h1>
          <p className="muted">Review event requests and keep track of the approved festival schedule.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="button button-secondary" onClick={() => setRetry(value => value + 1)} disabled={state.kind === 'loading'}>
            <RefreshCcw size={17} aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="button button-primary" onClick={() => onBrowse('pending')}>
            Review pending proposals <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </header>

      {state.kind === 'loading' && <div className="panel loading-state" role="status">Loading proposal overview...</div>}
      {state.kind === 'error' && <div className="panel error-state" role="alert">
        <AlertCircle size={22} aria-hidden="true" />
        <div><strong>Could not load the overview</strong><p>{state.message}</p></div>
        <button type="button" className="button button-secondary" onClick={() => setRetry(value => value + 1)}>Try again</button>
      </div>}
      {state.kind === 'ready' && <>
        <div className="stats-grid" aria-label="Proposal counts">
          {statCards.map(({ key, label, Icon, meta }) => (
            <button
              type="button"
              className="stat-card"
              key={key}
              onClick={() => onBrowse(key === 'total' ? undefined : key)}
              aria-label={label + ': ' + number(state.data.counts[key]) + '. View proposals.'}
            >
              <span className={'stat-icon stat-icon-' + key}><Icon size={21} aria-hidden="true" /></span>
              <span className="stat-label">{label}</span>
              <strong className="stat-value">{number(state.data.counts[key])}</strong>
              <span className="stat-meta"><span>{meta}</span><ArrowUpRight size={15} aria-hidden="true" /></span>
            </button>
          ))}
        </div>

        <div className="dashboard-grid">
          <section className="panel dashboard-stack" aria-labelledby="pending-title">
            <header className="panel-header">
              <div><p className="eyebrow">Action required</p><h2 id="pending-title">Review queue</h2><p className="muted"><span className="panel-count">{number(state.data.counts.pending)}</span> pending proposals · showing the next {state.data.pending.length}</p></div>
              <button type="button" className="button button-ghost" onClick={() => onBrowse('pending')}>View queue <ArrowRight size={16} aria-hidden="true" /></button>
            </header>
            {state.data.pending.length === 0 ? (
              <div className="empty-state"><CheckCircle2 size={28} aria-hidden="true" /><strong>You're all caught up</strong><p className="muted">New pending proposals will appear here.</p></div>
            ) : (
              <ul className="queue-list">{state.data.pending.map(proposal => <QueueRow key={proposal.id} proposal={proposal} onOpen={onOpen} />)}</ul>
            )}
          </section>

          <section className="panel dashboard-stack" aria-labelledby="schedule-title">
            <header className="panel-header">
              <div><p className="eyebrow">Schedule · IST</p><h2 id="schedule-title">Upcoming events</h2><p className="muted"><span className="panel-count">{number(state.data.upcomingCount)}</span> approved events · showing the next {state.data.upcoming.length}</p></div>
              <button type="button" className="button button-ghost" onClick={onSchedule}>View schedule <ArrowRight size={16} aria-hidden="true" /></button>
            </header>
            {state.data.upcoming.length === 0 ? (
              <div className="empty-state"><CalendarDays size={28} aria-hidden="true" /><strong>Nothing scheduled yet</strong><p className="muted">Approved future events will appear here.</p></div>
            ) : (
              <ul className="queue-list">{state.data.upcoming.map(proposal => <QueueRow key={proposal.id} proposal={proposal} onOpen={onOpen} schedule />)}</ul>
            )}
          </section>
        </div>
      </>}
    </section>
  );
}
