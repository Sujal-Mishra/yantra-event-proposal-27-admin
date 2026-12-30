import { NextResponse, type NextRequest } from 'next/server';
import { buildCsp, originOf, securityHeaders } from './lib/securityHeaders';

export function proxy(request: NextRequest) {
  const production = process.env.NODE_ENV === 'production';
  const { pathname } = request.nextUrl;
  if (production) {
    if (
      pathname === '/preview' ||
      pathname.startsWith('/preview/') ||
      pathname === '/api' ||
      pathname.startsWith('/api/') ||
      pathname.startsWith('/.')
    ) {
      return new NextResponse('Not found', { status: 404, headers: { ...securityHeaders(true), 'Cache-Control': 'no-store' } });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new NextResponse(null, { status: 405, headers: { ...securityHeaders(true), Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } });
    }
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp({
    nonce,
    production,
    apiOrigin: originOf(process.env.NEXT_PUBLIC_API_URL),
    authOrigin: originOf(process.env.NEXT_PUBLIC_NEON_AUTH_URL),
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  for (const [key, value] of Object.entries(securityHeaders(production))) response.headers.set(key, value);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|images/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
