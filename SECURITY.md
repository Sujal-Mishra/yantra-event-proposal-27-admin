# Security policy — Yantra admin portal

The admin portal is a browser-only Next.js application that talks directly to
the Yantra proposal API using Neon Auth bearer tokens. It has no server-side
database access, no API route handlers and no secrets in the client bundle.

## Security controls

### HTTP response policy

Applied in `src/proxy.ts` (pages) and `next.config.ts` (all responses):

- **Content-Security-Policy:** per-request cryptographic nonce with
  `'strict-dynamic'` for scripts; `object-src 'none'`, `frame-src 'none'`,
  `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`; connect
  origins restricted to the configured API and Neon Auth origins (HTTPS only
  in production). `style-src` retains `'unsafe-inline'` because the UI uses
  React inline style attributes; script `'unsafe-inline'` is never enabled.
- **Framing/sniffing/referrer:** `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`.
- **Permissions-Policy:** disables camera, microphone, geolocation, payment,
  USB and motion sensors.
- **Caching/indexing:** private HTML responses use `Cache-Control: private, no-store`;
  `X-Robots-Tag: noindex, nofollow, noarchive`; `public/robots.txt` disallows all.
- **Transport:** production sends `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  and CSP `upgrade-insecure-requests`.

### Route and build policy

- The `/preview` synthetic harness exists only under `next dev` (`page.dev.tsx`
  is excluded from production `pageExtensions`); production returns 404 for
  `/preview`, `/api/*` and dotfiles even as a defense-in-depth guard.
- Production rejects non-`GET`/`HEAD` page requests with 405; there are no
  Next.js route handlers or server actions in the application.
- `next build` disables client/server/prerender source maps; `npm run test:build`
  verifies the production output contains no `/preview` route, no `route.js` /
  API handlers, no source maps and no synthetic fixture strings.
- Dynamic rendering with per-request CSP nonces is enforced via
  `connection()` in `src/app/layout.tsx`.

### Authentication and client data handling

- All protected requests obtain a fresh short-lived Neon Auth access token and
  send it as `Authorization: Bearer`; API fetches use `cache: no-store` and
  `credentials: omit`. Tokens, proposal data and credentials are never stored in
  `localStorage`, `sessionStorage` (only a non-sensitive OAuth return hash is
  kept briefly), cookies or source code.
- Auth token network failures are treated as retryable errors, not session
  expiry. HTTP 401 retries once with a fresh token before expiring the session;
  only 403 `FORBIDDEN` triggers a permission recheck.
- API/auth origins are validated strictly (origin-only, no credentials/path/query/
  fragment, HTTPS outside localhost development, placeholders rejected).
- Backend CORS must allowlist the exact admin origin; Neon Auth must trust the
  same origin. Keep the backend's own JWT, rate-limit, validation and audit
  controls authoritative.

### Environment and secrets

- Only `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_NEON_AUTH_URL` and
  `NEXT_PUBLIC_MICROSOFT_ENABLED` belong in frontend env files. Never prefix
  secrets (database URLs, OAuth client secrets, Resend keys) with `NEXT_PUBLIC_`.
- `.env`/`.env.*` files are gitignored; commit only `.env.example` with public
  placeholders. Rotate any credential accidentally committed or shared.
- Production configurations must use HTTPS origins and exact admin origin
  allowlists.

### Dependency and CI policy

- Node.js 24 is pinned (`engines`, `.nvmrc`). CI runs ESLint, TypeScript,
  unit tests, production build, build-output policy check and
  `npm audit --omit=dev --audit-level=high`, plus isolated browser tests.
- Browser tests require `YANTRA_REQUIRE_BROWSER=1` in CI so they cannot silently
  skip.

## Reporting

Report suspected vulnerabilities privately to the repository maintainers rather
than opening a public issue. Include the affected route, reproduction steps and
impact; do not include real tokens, student data or production secrets.
