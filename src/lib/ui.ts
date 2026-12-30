export const ui = {
  pageHeading: 'flex flex-wrap items-center justify-between gap-3.5 mb-5 min-w-0',
  pageTitle: 'text-[20px] font-medium tracking-[-0.01em] leading-tight text-[#495057] break-words',
  pageSub: 'mt-1 text-[13px] text-[#878a99] leading-relaxed max-w-[68ch]',
  card: 'rounded bg-white shadow-[0_1px_2px_rgba(56,65,74,0.15)]',
  panelHeader: 'flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ebec] pb-3 mb-4',
  panelTitle: 'text-[15px] font-medium text-[#495057] leading-snug',
  panelSub: 'mt-0.5 text-[12px] text-[#878a99]',
  btn: 'inline-flex items-center justify-center gap-1.5 min-h-[34px] max-w-full px-3 py-1.5 rounded border text-[13px] font-medium leading-snug transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer',
  btnPrimary: 'bg-[#2e3191] border-[#2e3191] text-white hover:bg-[#242873] hover:border-[#242873]',
  btnSecondary: 'bg-white border-[#e9ebec] text-[#495057] hover:bg-[#f3f6f9] hover:text-[#2e3191]',
  btnGhost: 'bg-transparent border-transparent text-[#2e3191] hover:bg-[#e9eaf8] hover:text-[#242873]',
  btnDanger: 'bg-[#f06548] border-[#f06548] text-white hover:bg-[#cc563d] hover:border-[#cc563d]',
  iconBtn: 'inline-grid place-items-center w-[34px] h-[34px] shrink-0 p-0 rounded border border-[#e9ebec] bg-white text-[#495057] hover:bg-[#f3f6f9] hover:text-[#2e3191] disabled:opacity-55',
  input: 'w-full min-h-[36px] px-3 py-1.5 rounded border border-[#ced4da] bg-white text-[13px] leading-normal text-[#212529] placeholder:text-[#adb5bd] hover:border-[#b8bfc6] focus:outline-none focus:border-[#2e3191] focus:ring-[3px] focus:ring-[#2e3191]/15 disabled:opacity-55',
  textarea: 'w-full px-3 py-2 rounded border border-[#ced4da] bg-white text-[13px] leading-normal text-[#212529] placeholder:text-[#adb5bd] hover:border-[#b8bfc6] focus:outline-none focus:border-[#2e3191] focus:ring-[3px] focus:ring-[#2e3191]/15 disabled:opacity-55',
  label: 'grid gap-1.5 min-w-0 text-[12.5px] font-medium text-[#495057]',
  muted: 'text-[#878a99]',
  error: 'rounded border border-[#f9c1b6] bg-[#fde8e4] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#cc563d]',
  banner: 'flex flex-wrap items-center gap-2 rounded border border-[#bfc5e8] bg-[#e9eaf8] px-3 py-2.5 mb-3 text-[12.5px] leading-relaxed text-[#252973]',
  empty: 'grid place-items-center content-center gap-1.5 min-h-[130px] p-6 text-center rounded border border-dashed border-[#ced4da] bg-[#f9fbfc] text-[12.5px] text-[#878a99]',
  loading: 'flex items-center justify-center gap-2 p-7 text-[13px] text-[#878a99]',
  status: 'inline-flex items-center rounded px-2 py-1 text-[11px] font-medium leading-tight whitespace-nowrap',
  tableWrap: 'overflow-x-auto',
  table: 'w-full min-w-[680px] border-collapse text-[13px] leading-normal text-[#495057]',
  th: 'text-left whitespace-nowrap bg-[#f3f6f9] border-b border-[#e9ebec] px-3 py-2.5 text-[11px] font-semibold tracking-[0.03em] uppercase text-[#495057]',
  td: 'px-3 py-2.5 align-middle border-t border-[#e9ebec] text-[#495057]',
  sectionGap: 'grid gap-4 min-w-0',
} as const;

export const statusBadge: Record<string, string> = {
  pending: 'bg-[#fef4e4] text-[#d29c40]',
  under_consideration: 'bg-[#dff0fa] text-[#2385ba]',
  approved: 'bg-[#e9eaf8] text-[#242873]',
  rejected: 'bg-[#fde8e4] text-[#cc563d]',
};

export const statusLabel: Record<string, string> = {
  pending: 'Pending review',
  under_consideration: 'Under consideration',
  approved: 'Approved',
  rejected: 'Changes requested',
};

export const typeLabel: Record<string, string> = {
  tech_competition: 'Tech competition',
  hackathon: 'Hackathon',
  workshop: 'Workshop',
  tech_talk: 'Tech talk',
};
