import { ui } from '@/lib/ui';

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={'block animate-pulse rounded bg-[#e9ebec] ' + className} />;
}

export function SkeletonRows({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div className="grid gap-3" role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="grid gap-2 border-t border-[#eff2f7] pt-3 first:border-0 first:pt-0">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-[38%] max-w-[220px]" />
            <Skeleton className="h-2.5 w-16" />
          </div>
          <Skeleton className="h-2.5 w-[55%] max-w-[300px]" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6, label = 'Loading proposals' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>
      <div className="hidden overflow-hidden rounded border border-[#e9ebec] min-[821px]:block">
        <div className="grid grid-cols-[2.2fr_1.4fr_1fr_0.7fr_1fr_0.5fr] gap-4 bg-[#f3f6f9] px-3 py-2.5">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-2.5 w-14" />)}
        </div>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="grid grid-cols-[2.2fr_1.4fr_1fr_0.7fr_1fr_0.5fr] items-center gap-4 border-t border-[#eff2f7] px-3 py-3">
            <div className="grid gap-1.5"><Skeleton className="h-3 w-[72%]" /><Skeleton className="h-2.5 w-[48%]" /></div>
            <div className="grid gap-1.5"><Skeleton className="h-3 w-[70%]" /><Skeleton className="h-2.5 w-[52%]" /></div>
            <Skeleton className="h-3 w-[70%]" />
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-5 w-20 rounded" />
            <Skeleton className="h-3 w-10 justify-self-end" />
          </div>
        ))}
      </div>
      <div className="grid gap-2.5 min-[821px]:hidden">
        {Array.from({ length: Math.min(rows, 4) }, (_, index) => (
          <div key={index} className="grid gap-2.5 rounded border border-[#e9ebec] bg-white p-3">
            <div className="grid gap-1.5"><Skeleton className="h-3 w-[55%]" /><Skeleton className="h-2.5 w-[35%]" /></div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="grid gap-1.5"><Skeleton className="h-2 w-14" /><Skeleton className="h-3 w-full" /></div>
              <div className="grid gap-1.5"><Skeleton className="h-2 w-12" /><Skeleton className="h-3 w-full" /></div>
              <div className="grid gap-1.5"><Skeleton className="h-2 w-16" /><Skeleton className="h-3 w-full" /></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="grid gap-[18px]" role="status" aria-label="Loading overview">
      <span className="sr-only">Loading proposal overview…</span>
      <div className="grid grid-cols-5 gap-4 max-[1000px]:grid-cols-3 max-[820px]:grid-cols-2 max-[820px]:gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className={ui.card + ' grid min-h-[104px] content-start gap-2.5 px-5 py-[18px] max-[820px]:min-h-[86px] max-[820px]:p-3.5'}>
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="h-6 w-10" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-1">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className={ui.card + ' p-5 max-[820px]:p-4'}>
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#e9ebec] pb-3">
              <div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-2.5 w-24" /></div>
              <Skeleton className="h-3 w-16" />
            </div>
            <SkeletonRows rows={4} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading analytics">
      <span className="sr-only">Loading live analytics…</span>
      <Skeleton className="h-3 w-56" />
      <div className="grid grid-cols-4 gap-4 max-[1000px]:grid-cols-2 max-[820px]:gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={ui.card + ' grid min-h-[100px] content-start gap-2 p-4'}>
            <Skeleton className="h-2.5 w-24" /><Skeleton className="h-6 w-12" /><Skeleton className="h-2.5 w-28" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 max-[820px]:grid-cols-1">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className={ui.card + ' grid gap-4 p-5 max-[820px]:p-4'}>
            <div className="grid gap-1.5 border-b border-[#e9ebec] pb-3"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-2.5 w-40" /></div>
            <Skeleton className="h-14 w-24" />
            <Skeleton className="h-2 w-full" />
            <div className="grid gap-2.5">{Array.from({ length: 4 }, (_, i) => <div key={i} className="flex items-center justify-between gap-3"><Skeleton className="h-2.5 w-24" /><Skeleton className="h-2.5 w-8" /></div>)}</div>
          </div>
        ))}
      </div>
      <div className={ui.card + ' grid gap-3 p-5 max-[820px]:p-4'}>
        <Skeleton className="h-3.5 w-36" />
        <div className="grid grid-cols-2 gap-4 max-[820px]:grid-cols-1">{Array.from({ length: 4 }, (_, i) => <div key={i} className="grid gap-2"><div className="flex justify-between gap-3"><Skeleton className="h-3 w-32" /><Skeleton className="h-2.5 w-20" /></div><Skeleton className="h-2 w-full" /><Skeleton className="h-2.5 w-44" /></div>)}</div>
      </div>
    </div>
  );
}

export function DetailSkeleton({ label = 'Loading proposal' }: { label?: string }) {
  return (
    <div className="grid gap-4" role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>
      <div className="flex items-center gap-3.5">
        <Skeleton className="h-16 w-16 shrink-0 rounded" />
        <div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-5 w-56 max-w-[70%]" /><Skeleton className="h-3 w-40" /></div>
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="grid grid-cols-3 overflow-hidden rounded bg-white shadow-[0_1px_2px_rgba(56,65,74,0.15)] max-[820px]:grid-cols-1">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="grid gap-2 border-r border-[#e9ebec] px-[18px] py-3 last:border-r-0 max-[820px]:border-b max-[820px]:border-r-0 last:max-[820px]:border-b-0">
            <Skeleton className="h-2.5 w-16" /><Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(290px,350px)] items-start gap-4 max-[1150px]:grid-cols-1">
        <div className="grid gap-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className={ui.card + ' grid gap-4 p-5 max-[820px]:p-4'}>
              <div className="grid gap-1.5 border-b border-[#e9ebec] pb-3"><Skeleton className="h-3.5 w-32" /></div>
              {index === 0 ? <><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-[90%]" /><div className="grid grid-cols-2 gap-x-5 gap-y-3.5 max-[540px]:grid-cols-1">{Array.from({ length: 6 }, (_, i) => <div key={i} className="grid gap-1.5"><Skeleton className="h-2.5 w-20" /><Skeleton className="h-3 w-28" /></div>)}</div></> : <SkeletonRows rows={3} />}
            </div>
          ))}
        </div>
        <div className="grid gap-4 max-[1150px]:grid-cols-2 max-[820px]:grid-cols-1">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className={ui.card + ' grid gap-3.5 p-5 max-[820px]:p-4'}>
              <div className="border-b border-[#e9ebec] pb-3"><Skeleton className="h-3.5 w-24" /></div>
              {Array.from({ length: index === 0 ? 3 : 2 }, (_, i) => <div key={i} className="grid gap-1.5"><Skeleton className="h-2.5 w-16" /><Skeleton className="h-9 w-full rounded" /></div>)}
              <Skeleton className="h-9 w-full rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function VenueCardsSkeleton({ cards = 6, label = 'Loading venue records' }: { cards?: number; label?: string }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3.5" role="status" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className="grid gap-2 rounded border border-[#e9ebec] bg-white p-4 shadow-[0_1px_2px_rgba(56,65,74,0.08)] max-[820px]:p-3.5">
          <div className="flex items-start justify-between gap-2"><div className="grid flex-1 gap-1.5"><Skeleton className="h-3.5 w-[65%]" /><Skeleton className="h-2.5 w-[45%]" /></div><Skeleton className="h-5 w-14 rounded" /></div>
          <Skeleton className="h-3 w-24" /><Skeleton className="h-2.5 w-[80%]" /><Skeleton className="h-2.5 w-[60%]" /><Skeleton className="mt-1 h-8 w-28 rounded" />
        </div>
      ))}
    </div>
  );
}

export function ScheduleSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading venue schedule">
      <span className="sr-only">Loading venue schedule…</span>
      <div className="grid grid-cols-4 gap-4 max-[1000px]:grid-cols-2 max-[820px]:gap-2.5">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={ui.card + ' grid min-h-[86px] content-center gap-2 px-[18px] py-3.5 max-[820px]:px-3'}>
            <Skeleton className="h-2.5 w-24" /><Skeleton className="h-5 w-12" />
          </div>
        ))}
      </div>
      <div className={ui.card + ' overflow-hidden'}>
        <div className="flex items-center justify-between gap-3 px-[18px] pb-3 pt-4"><div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-2.5 w-44" /></div><Skeleton className="h-3 w-24" /></div>
        <div className="grid grid-cols-[150px_minmax(0,1fr)] border-y border-[#e9ebec] max-[820px]:grid-cols-[105px_minmax(0,1fr)]">
          <div className="grid gap-6 border-r border-[#e9ebec] bg-[#f9fbfc] p-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="grid gap-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-2 w-16" /></div>)}</div>
          <div className="grid gap-4 p-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="grid grid-cols-3 gap-4">{i % 2 ? <Skeleton className="col-span-2 col-start-2 h-12 rounded" /> : <Skeleton className="col-span-2 h-12 rounded" />}</div>)}</div>
        </div>
      </div>
    </div>
  );
}
