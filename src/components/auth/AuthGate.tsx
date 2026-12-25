'use client';
import type { ReactNode } from 'react';
import { ArrowRight, CircleAlert, LockKeyhole, LogOut, RefreshCw, TimerReset } from 'lucide-react';
import { Brand } from '@/components/Brand';
import type { Provider } from '@/lib/contracts';
import type { GateState } from '@/lib/session';
import { ui } from '@/lib/ui';
import { Skeleton } from '@/components/Skeleton';

function GoogleMark() {
  return (
    <svg className="h-[22px] w-[22px] justify-self-center" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path fill="#4285f4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z" />
      <path fill="#34a853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
      <path fill="#fbbc05" d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z" />
      <path fill="#ea4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.79l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.99 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg className="h-5 w-5 justify-self-center" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path fill="#f25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7fba00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00a4ef" d="M1 12.5h10.5V23H1z" />
      <path fill="#ffb900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  );
}

const initials = (identity: { name: string }) =>
  identity.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A';

export function GateShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-4 py-8 bg-[#2e3191]"
      style={{ backgroundImage: 'radial-gradient(circle at 18% 16%, rgba(255,255,255,0.12) 0, transparent 38%), linear-gradient(160deg, #3438a3 0%, #2e3191 48%, #23267a 100%)' }}>
      <div className="pointer-events-none absolute inset-0 opacity-[0.14]" aria-hidden="true"
        style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.85) 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full border-[28px] border-white/[0.06]" aria-hidden="true"></div>
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full border-[34px] border-white/[0.06]" aria-hidden="true"></div>
      <section className="relative z-[1] flex w-full max-w-[540px] flex-col gap-4 rounded bg-white px-10 py-11 shadow-[0_24px_70px_rgba(16,20,60,0.35)] max-[540px]:px-7 max-[540px]:py-9">
        <img src="/images/vit-wordmark.png" alt="Vellore Institute of Technology" className="mx-auto mb-2 h-11 w-auto" />
        {children}
      </section>
    </main>
  );
}

export function ConfigurationError({ message }: { message: string }) {
  return (
    <GateShell>
      <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2e3191]"><CircleAlert size={16} /> Setup required</div>
      <h2 className="text-center text-[24px] font-medium text-[#495057]">Connect your workspace.</h2>
      <p className="text-center text-[14px] leading-relaxed text-[#878a99]">The admin interface needs the institutional authentication and proposal API origins.</p>
      <div className="flex items-start gap-2 rounded border border-[#e9ebec] bg-[#f3f6f9] px-4 py-3 text-[13px] leading-relaxed text-[#495057]"><CircleAlert size={18} className="mt-px shrink-0 text-[#2e3191]" /><span>{message}</span></div>
      <p className="text-center text-[13px] text-[#878a99]">No student or proposal records have been loaded.</p>
    </GateShell>
  );
}

interface AuthGateProps {
  state: GateState;
  microsoftEnabled: boolean;
  onSignIn: (provider: Provider) => void;
  onSignOut: () => void;
  onRetry: () => void;
}

export function AuthGate({ state, microsoftEnabled, onSignIn, onSignOut, onRetry }: AuthGateProps) {
  const { gate, identity, notice, busy } = state;
  const canSignIn = gate === 'signed-out' || gate === 'expired' || gate === 'error';
  const heading =
    gate === 'checking' ? 'Checking access.' :
    gate === 'denied' ? 'Access restricted.' :
    gate === 'expired' ? 'Sign in again.' :
    gate === 'error' ? 'Unable to verify access.' :
    'Welcome, organizer.';
  const description =
    gate === 'checking' ? 'Restoring your institutional session and confirming administrator permissions.' :
    gate === 'denied' ? 'This account is signed in, but it does not have administrator authorization for the proposal workspace.' :
    gate === 'expired' ? 'Your session ended or your permissions changed. Sign in again to continue where you left off.' :
    gate === 'error' ? 'We could not confirm your session with the proposal service.' :
    'This portal is intended for authorized VIT administrators only. Signing in with a VIT account does not automatically grant administrator access or permission to view.';

  const pill = gate === 'checking'
    ? 'border-[#d6d9f0] bg-[#f3f4fb] text-[#3b409c]'
    : gate === 'denied' || gate === 'error' || gate === 'expired'
      ? 'border-[#fce3b7] bg-[#fef4e4] text-[#b58535]'
      : 'border-[#bfc5e8] bg-[#e9eaf8] text-[#242873]';

  return (
    <GateShell>
      <header className="flex min-h-7 flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-1.5 text-center text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2e3191]"><LockKeyhole size={16} /> Students' Welfare Access</div>
        {gate !== 'signed-out' && (
          <span className={'inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11.5px] font-semibold ' + pill}>
            {gate === 'checking' ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" /> :
              gate === 'expired' ? <TimerReset size={13} /> : <CircleAlert size={13} />}
            {gate === 'checking' ? 'Verifying session' : gate === 'denied' ? 'Restricted' : gate === 'expired' ? 'Session expired' : 'Verification failed'}
          </span>
        )}
      </header>
      <h2 className="text-center text-[24px] font-medium tracking-[-0.01em] text-[#495057]">{heading}</h2>
      <p className="mx-auto min-h-[3.2em] max-w-[46ch] text-center text-[14px] leading-relaxed text-[#878a99]">{description}</p>

      {gate === 'checking' && (
        <div className="grid gap-3 rounded border border-[#e9ebec] bg-[#f3f6f9] p-4" role="status" aria-label="Restoring your session">
          <span className="sr-only">Restoring your session and verifying privileges…</span>
          <div className="grid gap-2" aria-hidden="true"><Skeleton className="mx-auto h-2.5 w-2/3" /><Skeleton className="mx-auto h-2.5 w-1/2" /></div>
          <div className="mx-auto h-[38px] w-full max-w-[260px] animate-pulse rounded border border-[#e9ebec] bg-[#e9eaf8]" aria-hidden="true" />
        </div>
      )}

      {notice && <div className={ui.error + ' flex items-start justify-center gap-2 text-center'} role="alert"><CircleAlert size={17} className="mt-0.5 shrink-0" /><span>{notice}</span></div>}

      {gate === 'denied' && identity && (
        <div className="flex min-w-0 items-center justify-center gap-3 rounded border border-[#e9ebec] bg-[#f3f6f9] p-3.5 text-center">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded bg-[#e9eaf8] text-[13px] font-semibold text-[#2e3191]" aria-hidden="true">{initials(identity)}</div>
          <div className="grid min-w-0 justify-items-center gap-0.5">
            <strong className="truncate text-[14px] font-medium text-[#495057]">{identity.name}</strong>
            <small className="break-all text-[12px] text-[#878a99]" title={identity.email}>{identity.email}</small>
          </div>
        </div>
      )}

      <div className="mt-1 grid gap-3">
        {canSignIn && (
          <>
            {gate === 'error' && (
              <button type="button" className={ui.btn + ' ' + ui.btnSecondary + ' w-full min-h-[52px] text-[14px]'} disabled={busy} onClick={onRetry}><RefreshCw size={17} /> Retry verification</button>
            )}
            <button type="button" className="grid min-h-[54px] w-full grid-cols-[24px_minmax(0,1fr)_20px] items-center gap-2.5 rounded border border-[#e9ebec] bg-white px-4 text-[14px] font-medium text-[#495057] shadow-[0_1px_2px_rgba(56,65,74,0.1)] transition-colors hover:border-[#2e3191] hover:bg-[#f9fbfc] disabled:opacity-55" onClick={() => onSignIn('google')} disabled={busy} aria-busy={busy}>
              <GoogleMark />
              <span className="min-w-0 text-center">{busy ? 'Connecting…' : 'Continue with Google'}</span>
              {busy ? <span className="h-4 w-4 animate-spin justify-self-end rounded-full border-2 border-current border-r-transparent" aria-hidden="true" /> : <ArrowRight size={19} className="justify-self-end text-[#878a99]" />}
            </button>
            {microsoftEnabled && (
              <button type="button" className="grid min-h-[54px] w-full grid-cols-[24px_minmax(0,1fr)_20px] items-center gap-2.5 rounded border border-[#e9ebec] bg-white px-4 text-[14px] font-medium text-[#495057] transition-colors hover:bg-[#f9fbfc] disabled:opacity-55" onClick={() => onSignIn('microsoft')} disabled={busy}>
                <MicrosoftMark /><span className="text-center">Continue with Microsoft</span><ArrowRight size={19} className="justify-self-end text-[#878a99]" />
              </button>
            )}
            {notice.startsWith('Sign-out was not confirmed') && (
              <button type="button" className={ui.btn + ' ' + ui.btnGhost + ' w-full'} disabled={busy} onClick={onSignOut}>Retry sign-out</button>
            )}
            {gate === 'signed-out' && (
              <p className="m-0 flex flex-wrap items-center justify-center gap-1.5 text-center text-[12.5px] leading-relaxed text-[#878a99]">Use your <strong className="rounded border border-[#bfc5e8] bg-[#e9eaf8] px-2 py-0.5 font-medium text-[#252973]">@vitstudent.ac.in</strong> or <strong className="rounded border border-[#bfc5e8] bg-[#e9eaf8] px-2 py-0.5 font-medium text-[#252973]">@vit.ac.in</strong> account.</p>
            )}
          </>
        )}
        {gate === 'denied' && (
          <button type="button" className={ui.btn + ' ' + ui.btnPrimary + ' w-full min-h-[52px] text-[14px]'} disabled={busy} onClick={onSignOut}>
            <span>{busy ? 'Signing out…' : 'Sign out'}</span><LogOut size={18} />
          </button>
        )}
      </div>
    </GateShell>
  );
}
