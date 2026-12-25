export function Brand({ compact = false }: { compact?: boolean } = {}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid h-10 w-10 flex-none place-items-center rounded bg-white p-1 shadow-[0_1px_2px_rgba(15,34,58,0.2)]">
        <img src="/images/vit-seal.webp" alt="VIT Vellore seal" className="h-full w-full object-contain" />
      </span>
      <div className={'min-w-0 gap-1 leading-none ' + (compact ? 'hidden' : 'grid')}>
        <strong className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.02em] text-white">YANTRA <span className="text-[#bfc5e8]">&apos;27</span></strong>
        <small className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#c2c7ef]">VIT VELLORE</small>
      </div>
    </div>
  );
}
