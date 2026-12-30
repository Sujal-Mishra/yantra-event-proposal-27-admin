const DEV_CONNECT = ['http://localhost:*', 'http://127.0.0.1:*', 'ws://localhost:*', 'ws://127.0.0.1:*'];
export function originOf(value: string | undefined) {
  if (!value) return '';
  try {
    const url = new URL(value.trim());
    return url.origin === 'null' ? '' : url.origin;
  } catch {
    return '';
  }
}
export function buildCsp(options: { nonce?: string; production?: boolean; apiOrigin?: string; authOrigin?: string } = {}) {
  const production = options.production ?? process.env.NODE_ENV === 'production';
  const script = ["'self'"];
  if (options.nonce) script.push(`'nonce-${options.nonce}'`, "'strict-dynamic'");
  if (!production) script.push("'unsafe-eval'");
  const connect = ["'self'"];
  for (const origin of [originOf(options.apiOrigin), originOf(options.authOrigin)]) {
    if (!origin || connect.includes(origin)) continue;
    if (production && !origin.startsWith('https://')) continue;
    connect.push(origin);
  }
  if (!production) connect.push(...DEV_CONNECT);
  const directives = [
    "default-src 'self'",
    `script-src ${script.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${[...new Set(connect)].join(' ')}`,
    "media-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (production) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}
export function securityHeaders(production = process.env.NODE_ENV === 'production') {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-DNS-Prefetch-Control': 'off',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    ...(production ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  } as Record<string, string>;
}
