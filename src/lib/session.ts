import { ApiError, errorMessage } from './api';
import type { AdminApi, AuthPort, Identity, Provider } from './contracts';

export type Gate = 'checking' | 'signed-out' | 'authorized' | 'denied' | 'expired' | 'error';

export interface GateState {
  gate: Gate;
  identity: Identity | null;
  notice: string;
  superAdmin: boolean;
  busy: boolean;
}

export const initialGateState: GateState = {
  gate: 'checking',
  identity: null,
  notice: '',
  superAdmin: false,
  busy: false,
};

type Listener = () => void;

export class SessionStore {
  private state: GateState = initialGateState;
  private readonly listeners = new Set<Listener>();
  private generation = 0;
  private started = false;
  private checking: Promise<void> | null = null;
  private operating = false;
  private redirecting = false;
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly auth: AuthPort, private readonly api: AdminApi) {}

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.state;

  getServerSnapshot = () => initialGateState;

  private update(patch: Partial<GateState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private clearRedirectTimer() {
    if (this.redirectTimer !== null) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }
  }

  private async loadRole() {
    return this.api.accessRole
      ? await this.api.accessRole()
      : { isAdmin: await this.api.role(), isSuperAdmin: false };
  }

  start() {
    if (this.started) return;
    this.started = true;
    void this.verify();
  }

  verify(): Promise<void> {
    if (this.checking) return this.checking;
    if (this.state.gate === 'authorized') return Promise.resolve();
    const task = this.runVerify().finally(() => {
      if (this.checking === task) this.checking = null;
    });
    this.checking = task;
    return task;
  }

  private async runVerify() {
    const current = ++this.generation;
    this.update({ gate: 'checking', notice: '' });
    let user: Identity | null = null;
    try {
      user = await this.auth.session();
      if (current !== this.generation) return;
      if (!user) {
        this.update({ gate: 'signed-out', identity: null, superAdmin: false });
        return;
      }
      const role = await this.loadRole();
      if (current !== this.generation) return;
      if (role.isAdmin !== true) {
        this.update({ gate: 'denied', identity: user, superAdmin: false });
        return;
      }
      this.update({ gate: 'authorized', identity: user, superAdmin: role.isSuperAdmin === true, notice: '' });
    } catch (error) {
      if (current !== this.generation) return;
      if (error instanceof ApiError && error.status === 401) {
        this.sessionLost();
        return;
      }
      this.update({ gate: 'error', identity: user ?? this.state.identity, superAdmin: false, notice: errorMessage(error) });
    }
  }

  sessionLost() {
    if (this.state.gate === 'expired' && !this.state.identity) return;
    this.api.reset?.();
    ++this.generation;
    this.checking = null;
    this.operating = false;
    this.redirecting = false;
    this.clearRedirectTimer();
    this.update({
      gate: 'expired',
      identity: null,
      superAdmin: false,
      busy: false,
      notice: 'Your session expired or your permissions changed. Sign in again to continue.',
    });
  }

  resume() {
    this.clearRedirectTimer();
    if (!this.redirecting) return;
    this.redirecting = false;
    this.operating = false;
    if (this.state.busy) this.update({ busy: false });
    if (this.state.gate !== 'authorized') void this.verify();
  }

  async recheckPermissions() {
    if (this.state.gate !== 'authorized') return;
    const current = ++this.generation;
    try {
      const role = await this.loadRole();
      if (current !== this.generation) return;
      if (role.isAdmin !== true) {
        this.update({ gate: 'denied', superAdmin: false, notice: '' });
        return;
      }
      if ((role.isSuperAdmin === true) !== this.state.superAdmin)
        this.update({ superAdmin: role.isSuperAdmin === true });
    } catch (error) {
      if (current !== this.generation) return;
      if (error instanceof ApiError && error.status === 401) {
        this.sessionLost();
        return;
      }
      this.update({ gate: 'error', identity: this.state.identity, superAdmin: false, notice: errorMessage(error) });
    }
  }

  async signIn(provider: Provider) {
    if (this.operating) return;
    this.operating = true;
    this.update({ busy: true, notice: '' });
    let redirected = false;
    try {
      redirected = await this.auth.signIn(provider);
      if (redirected) {
        this.redirecting = true;
        this.clearRedirectTimer();
        this.redirectTimer = setTimeout(() => {
          this.redirectTimer = null;
          if (this.redirecting) this.resume();
        }, 8000);
      } else if (this.state.gate !== 'authorized') await this.verify();
    } catch {
      this.update({ notice: 'Sign-in could not be started. Check your connection and retry.' });
    } finally {
      if (!redirected) {
        this.operating = false;
        this.update({ busy: false });
      }
    }
  }

  async signOut() {
    if (this.operating) return;
    this.operating = true;
    this.redirecting = false;
    this.clearRedirectTimer();
    this.api.reset?.();
    ++this.generation;
    this.checking = null;
    this.update({ gate: 'signed-out', identity: null, superAdmin: false, notice: '', busy: true });
    try {
      await this.auth.signOut();
    } catch {
      this.update({ notice: 'Sign-out was not confirmed. Please retry or close the browser session.' });
    } finally {
      this.operating = false;
      this.update({ busy: false });
    }
  }
}

const stores = new WeakMap<AuthPort, WeakMap<AdminApi, SessionStore>>();

export function getSessionStore(auth: AuthPort, api: AdminApi) {
  let byApi = stores.get(auth);
  if (!byApi) {
    byApi = new WeakMap();
    stores.set(auth, byApi);
  }
  let store = byApi.get(api);
  if (!store) {
    store = new SessionStore(auth, api);
    byApi.set(api, store);
  }
  return store;
}
