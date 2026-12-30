'use client';
import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, RefreshCcw } from 'lucide-react';
import type { AdminApi, Proposal, Status } from '@/lib/contracts';
import { statusLabels, typeLabels } from '@/lib/contracts';
import { dateLabel, timeLabel, upcomingCursor } from '@/lib/time';
import { errorMessage, isAbortError } from '@/lib/api';
import { ui } from '@/lib/ui';
import { DashboardSkeleton } from '@/components/Skeleton';

interface DashboardProps {
  api: AdminApi;
  onOpen: (id: string) => void;
  onBrowse: (status?: Status) => void;
  onSchedule: () => void;
  refresh: number;
}
interface Counts { total: number; pending: number; under_consideration: number; approved: number; rejected: number }
interface DashboardData { counts: Counts; pending: Proposal[]; upcoming: Proposal[]; upcomingCount: number }
type DashboardState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: DashboardData };

const number = (value: number) => value.toLocaleString('en-IN');

function QueueRow({ proposal, onOpen, schedule = false }: { proposal: Proposal; onOpen: (id: string) => void; schedule?: boolean }) {
  return (
    <li>
      <button type="button" className="flex w-full items-center justify-between gap-3 border-0 bg-transparent py-3 text-left text-[#495057] hover:text-[#2e3191]" onClick={() => onOpen(proposal.id)}>
        <span className="grid min-w-0 flex-1 gap-0.5 text-left">
          <strong className="break-words text-[13px] font-medium text-inherit">{proposal.event_title}</strong>
          <span className="break-words text-[11.5px] leading-normal text-[#878a99]">{proposal.cc_name} · {typeLabels[proposal.type]}{schedule ? ` · ${proposal.preferred_venue?.trim() || 'Unassigned venue'}` : ''}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 whitespace-nowrap text-[11.5px] tabular-nums text-[#878a99]">
          <span>{dateLabel(proposal.start_at)}</span>
          {schedule && <small className="text-[11px] text-[#adb5bd]">{timeLabel(proposal.start_at)} IST</small>}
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
      setState({ kind: 'ready', data: {
        counts: { total: total.pagination.total, pending: pending.pagination.total, under_consideration: underConsideration.pagination.total, approved: approved.pagination.total, rejected: rejected.pagination.total },
        pending: pending.data, upcoming: upcoming.data, upcomingCount: upcoming.pagination.total
      }});
    }).catch(error => {
      if (!live || signal.aborted || isAbortError(error)) return;
      setState({ kind: 'error', message: errorMessage(error) });
    });
    return () => { live = false; controller.abort(); };
  }, [api, refresh, retry]);

  const statCards = [
    { key: 'total' as const, label: 'Total proposals' },
    { key: 'pending' as const, label: statusLabels.pending },
    { key: 'under_consideration' as const, label: statusLabels.under_consideration },
    { key: 'approved' as const, label: statusLabels.approved },
    { key: 'rejected' as const, label: statusLabels.rejected }
  ];

  return (
    <section aria-labelledby="dashboard-title">
      <header className={ui.pageHeading}>
        <div>
          <h1 id="dashboard-title" className={ui.pageTitle}>Overview</h1>
          <p className={ui.pageSub}>Proposals and the approved festival schedule at a glance.</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className={ui.btn + ' ' + ui.btnSecondary} onClick={() => setRetry(value => value + 1)} disabled={state.kind === 'loading'}><RefreshCcw size={14}/> Refresh</button>
          <button type="button" className={ui.btn + ' ' + ui.btnPrimary} onClick={() => onBrowse('pending')}>Review pending <ArrowRight size={14}/></button>
        </div>
      </header>

      {state.kind === 'loading' && <DashboardSkeleton/>}
      {state.kind === 'error' && <div className={ui.card + ' ' + ui.error + ' flex flex-wrap items-center gap-3 p-5'} role="alert">
        <AlertCircle size={20} className="shrink-0"/>
        <div className="flex-1"><strong className="block text-[13px] font-medium">Could not load the overview</strong><p className="mt-0.5 text-[12px]">{state.message}</p></div>
        <button type="button" className={ui.btn + ' ' + ui.btnSecondary} onClick={() => setRetry(value => value + 1)}>Try again</button>
      </div>}
      {state.kind === 'ready' && <>
        <div className="mb-[18px] grid grid-cols-5 gap-4 max-[1000px]:grid-cols-3 max-[820px]:grid-cols-2 max-[820px]:gap-3" aria-label="Proposal counts">
          {statCards.map(({ key, label }) => (
            <button type="button" key={key} onClick={() => onBrowse(key === 'total' ? undefined : key)} aria-label={label + ': ' + number(state.data.counts[key]) + '. View proposals.'}
              className="flex min-h-[104px] flex-col items-start justify-start gap-1.5 rounded border-0 bg-white px-5 py-[18px] text-left shadow-[0_1px_2px_rgba(56,65,74,0.15)] transition-shadow hover:shadow-[0_2px_6px_rgba(56,65,74,0.18)] max-[820px]:min-h-[88px] max-[820px]:px-4 max-[820px]:py-3.5">
              <span className="text-[11.5px] font-medium uppercase leading-snug tracking-[0.03em] text-[#878a99]">{label}</span>
              <strong className="text-[24px] font-medium leading-tight tracking-[-0.01em] text-[#495057] max-[820px]:text-[21px] max-[540px]:text-[19px]">{number(state.data.counts[key])}</strong>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-1">
          <section className={ui.card + ' p-5 max-[820px]:p-4'} aria-labelledby="pending-title">
            <header className={ui.panelHeader + ' mb-2'}>
              <div><h2 id="pending-title" className={ui.panelTitle}>Review queue</h2><p className={ui.panelSub}><span className="text-[#878a99]">{number(state.data.counts.pending)}</span> pending proposals</p></div>
              <button type="button" className={ui.btn + ' ' + ui.btnGhost} onClick={() => onBrowse('pending')}>View all <ArrowRight size={14}/></button>
            </header>
            {state.data.pending.length === 0 ? (
              <div className={ui.empty}><strong className="text-[13px] font-medium text-[#495057]">You&apos;re all caught up</strong><p>New pending proposals will appear here.</p></div>
            ) : (
              <ul className="grid list-none gap-0 p-0 [&>li+li]:border-t [&>li+li]:border-[#eff2f7]">{state.data.pending.map(proposal => <QueueRow key={proposal.id} proposal={proposal} onOpen={onOpen} />)}</ul>
            )}
          </section>

          <section className={ui.card + ' p-5 max-[820px]:p-4'} aria-labelledby="schedule-title">
            <header className={ui.panelHeader + ' mb-2'}>
              <div><h2 id="schedule-title" className={ui.panelTitle}>Upcoming events</h2><p className={ui.panelSub}><span className="text-[#878a99]">{number(state.data.upcomingCount)}</span> approved upcoming</p></div>
              <button type="button" className={ui.btn + ' ' + ui.btnGhost} onClick={onSchedule}>View schedule <ArrowRight size={14}/></button>
            </header>
            {state.data.upcoming.length === 0 ? (
              <div className={ui.empty}><strong className="text-[13px] font-medium text-[#495057]">No upcoming events</strong><p>Approved events will appear here.</p></div>
            ) : (
              <ul className="grid list-none gap-0 p-0 [&>li+li]:border-t [&>li+li]:border-[#eff2f7]">{state.data.upcoming.map(proposal => <QueueRow key={proposal.id} proposal={proposal} onOpen={onOpen} schedule />)}</ul>
            )}
          </section>
        </div>
      </>}
    </section>
  );
}
