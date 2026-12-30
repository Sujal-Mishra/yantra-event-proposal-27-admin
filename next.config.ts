import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import { securityHeaders } from './src/lib/securityHeaders';

export default function nextConfig(phase: string): NextConfig {
  const development = phase === PHASE_DEVELOPMENT_SERVER;
  const production = !development;
  const base = Object.entries(securityHeaders(production)).map(([key, value]) => ({ key, value }));
  return {
    poweredByHeader: false,
    productionBrowserSourceMaps: false,
    reactStrictMode: true,
    enablePrerenderSourceMaps: false,
    experimental: { serverSourceMaps: false },
    pageExtensions: development ? ['dev.tsx', 'tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js'],
    async headers() {
      return [
        { source: '/(.*)', headers: base },
        {
          source: '/((?!_next/static|_next/image|favicon.ico|images/).*)',
          headers: [
            { key: 'Cache-Control', value: 'private, no-store' },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          ],
        },
      ];
    },
  };
}
