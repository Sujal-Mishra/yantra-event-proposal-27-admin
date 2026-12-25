'use client';
import { useMemo } from 'react';
import { App, ConfigurationError } from '@/components/App';
import { createInstitutionalAuth } from '@/lib/auth';
import { createApi } from '@/lib/api';

type Setup =
  | { error: string }
  | { auth: ReturnType<typeof createInstitutionalAuth>; api: ReturnType<typeof createApi>; microsoftEnabled: boolean };

export default function AdminPortal() {
  const setup = useMemo<Setup>(() => {
    try {
      const authUrl = process.env.NEXT_PUBLIC_NEON_AUTH_URL;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!authUrl || !apiUrl) throw new Error('Configure NEXT_PUBLIC_API_URL and NEXT_PUBLIC_NEON_AUTH_URL in an environment file.');
      const auth = createInstitutionalAuth(authUrl);
      const api = createApi(apiUrl, auth, () => window.dispatchEvent(new Event('yantra:session-lost')), fetch, () => window.dispatchEvent(new Event('yantra:permission-lost')));
      return { auth, api, microsoftEnabled: process.env.NEXT_PUBLIC_MICROSOFT_ENABLED === 'true' };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Invalid configuration' };
    }
  }, []);

  if ('error' in setup) return <ConfigurationError message={setup.error} />;
  return <App auth={setup.auth} api={setup.api} microsoftEnabled={setup.microsoftEnabled} />;
}
