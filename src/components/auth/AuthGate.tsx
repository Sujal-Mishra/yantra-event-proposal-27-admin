'use client';
import type { ReactNode } from 'react';
import { ArrowRight, CircleAlert, LockKeyhole, LogOut, RefreshCw, ShieldCheck, TimerReset } from 'lucide-react';
import { Brand } from '@/components/Brand';
import type { Provider } from '@/lib/contracts';
import type { GateState } from '@/lib/session';

function GoogleMark() {
  return (
    <svg className="provider-mark" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path fill="#4285f4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z" />
      <path fill="#34a853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
      <path fill="#fbbc05" d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z" />
      <path fill="#ea4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.79l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.99 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg className="provider-mark" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#f25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7fba00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00a4ef" d="M1 12.5h10.5V23H1z" />
      <path fill="#ffb900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  );
}

const initials = (identity: { name: string }) =>
  identity.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'A';

export function GateShell({ children }: { children: ReactNode }) {
  return (
    <main className="login-shell">
      <section className="login-hero" aria-label="YANTRA '27">
        <Brand />
        <div className="login-hero-content">
          <div className="eyebrow">CONTROL / 2027</div>
          <h1>Every idea.<br /><span className="login-hero-accent">One festival.</span></h1>
          <p>The administrative workspace for the clubs, chapters and events shaping YANTRA &apos;27.</p>
          <div className="login-hero-rule" />
          <ul className="login-hero-points">
            <li><ShieldCheck size={17} /><span><strong>Institutional access</strong>Verified VIT accounts only</span></li>
            <li><LockKeyhole size={17} /><span><strong>Role-checked access</strong>Admin permissions validated every session</span></li>
          </ul>
        </div>
        <div className="login-hero-foot">VIT VELLORE <span>EVENT PROPOSALS</span></div>
      </section>
      <section className="login-form">
        <div className="login-card">{children}</div>
        <small className="login-copy">YANTRA &apos;27 · Organizing committee</small>
      </section>
    </main>
  );
}

export function ConfigurationError({ message }: { message: string }) {
  return (
    <GateShell>
      <div className="eyebrow"><CircleAlert size={14} /> Setup required</div>
      <h2>Connect your workspace.</h2>
      <p>The admin interface needs the institutional authentication and proposal API origins.</p>
      <div className="config-note"><CircleAlert size={18} /><span>{message}</span></div>
      <p className="muted">No student or proposal records have been loaded.</p>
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
    'Use your verified VIT institutional account to access the proposal review workspace.';

  return (
    <GateShell>
      <header className="auth-card-head">
        <div className="eyebrow"><LockKeyhole size={14} /> ADMIN ACCESS</div>
        {gate !== 'signed-out' && (
          <span className={`auth-status-pill${gate === 'checking' || gate === 'authorized' ? '' : ' is-warn'}`}>
            {gate === 'checking' ? <span className="auth-spinner" aria-hidden="true" /> :
              gate === 'authorized' ? <ShieldCheck size={13} /> :
              gate === 'expired' ? <TimerReset size={13} /> : <CircleAlert size={13} />}
            {gate === 'checking' ? 'Verifying session' :
              gate === 'denied' ? 'Restricted' :
              gate === 'expired' ? 'Session expired' :
              gate === 'error' ? 'Verification failed' : 'Verified'}
          </span>
        )}
      </header>

      <h2>{heading}</h2>
      <p className="auth-description">{description}</p>

      {gate === 'checking' && (
        <div className="auth-progress" role="status">
          <div className="auth-progress-bar" aria-hidden="true"><span /></div>
          <span>Restoring your session and verifying privileges…</span>
        </div>
      )}

      {notice && <div className="auth-error" role="alert"><CircleAlert size={18} /><span>{notice}</span></div>}

      {gate === 'denied' && identity && (
        <div className="auth-identity">
          <div className="auth-avatar" aria-hidden="true">{initials(identity)}</div>
          <div className="auth-identity-text">
            <strong>{identity.name}</strong>
            <small title={identity.email}>{identity.email}</small>
          </div>
        </div>
      )}

      <div className="auth-actions">
        {canSignIn && (
          <>
            {gate === 'error' && (
              <button type="button" className="button button-secondary auth-action" disabled={busy} onClick={onRetry}>
                <RefreshCw size={16} /> Retry verification
              </button>
            )}
            <button
              type="button"
              className="button button-primary login-provider auth-action"
              onClick={() => onSignIn('google')}
              disabled={busy}
              aria-busy={busy}
            >
              <GoogleMark />
              <span>{busy ? 'Connecting…' : 'Continue with Google'}</span>
              {busy ? <span className="auth-spinner" aria-hidden="true" /> : <ArrowRight size={18} />}
            </button>
            {microsoftEnabled && (
              <button
                type="button"
                className="button button-secondary login-provider auth-action"
                onClick={() => onSignIn('microsoft')}
                disabled={busy}
              >
                <MicrosoftMark />
                <span>Continue with Microsoft</span>
                <ArrowRight size={18} />
              </button>
            )}
            {canSignIn && notice.startsWith('Sign-out was not confirmed') && (
              <button type="button" className="button button-ghost auth-action" disabled={busy} onClick={onSignOut}>
                Retry sign-out
              </button>
            )}
            {gate === 'signed-out' && (
              <p className="auth-hint">Use your <strong>@vitstudent.ac.in</strong> or <strong>@vit.ac.in</strong> account.</p>
            )}
          </>
        )}
        {gate === 'denied' && (
          <button type="button" className="button button-primary auth-action" disabled={busy} onClick={onSignOut}>
            <span>{busy ? 'Signing out…' : 'Sign out'}</span>
            <LogOut size={17} />
          </button>
        )}
      </div>

      <div className="config-note">
        <ShieldCheck size={17} />
        <span>Permissions are verified by the proposal service. Signing in alone does not grant admin access.</span>
      </div>
    </GateShell>
  );
}
