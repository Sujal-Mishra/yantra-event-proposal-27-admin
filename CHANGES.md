# Admin frontend hardening (`fix/backend-contract`)

This branch aligns the Yantra admin portal (`yantra-event-proposal-27-admin`)
with the backend mainline (`yantra-event-proposal-27` dev/main at `a5b828d`,
PRs #1–#3) and hardens the portal's runtime, tests, tooling and documentation.

## Contracts, auth, API and session

- `src/lib/contracts.ts`: backend-returned nullable fields are required-but-
  nullable; added `AdminProposal` (`duration`, `poc`, `financials`), typed admin
  list responses, `StatusUpdate.expected_updated_at`, `LogisticsUpdate.expected`,
  `AuditAction` (`featured_changed`, `document_changed`, …) and
  `AccessUpdateResult`. `rejected` displays as **Changes requested**.
- `src/lib/config.ts`: shared origin validators aligned with backend rules:
  API origin has no credentials/path/query/fragment, production requires HTTPS
  (localhost HTTP allowed in development), placeholder hosts rejected; Neon
  Auth URL must end in `/auth` (trailing slash normalized), reject
  credentials/query/fragment and require HTTPS in production.
- `src/lib/auth.ts`: typed `AuthError` (`signed-out`, `network`, `unknown`) so
  token-provider/network failures do not masquerade as session expiry; OAuth
  return path/hash preserved via sessionStorage.
- `src/lib/session.ts`: transient role-check failures show an error/retry gate
  while retaining identity; `sessionLost()` is idempotent and resets pending API
  work; `signOut()` resets pending GETs; 401 from role checks expires the session;
  generation guards ignore late verification responses.
- `src/lib/api.ts`:
  - Code-first error mapping before generic status branches (`DATABASE_BUSY`,
    `DATABASE_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`, `BOOKING_STALE`,
    `BOOKING_ALREADY_STARTED`, `VENUE_*`, `INVALID_DOCUMENT*`, `PROTECTED_ADMIN`,
    `WRITE_CONFLICT`, `RATE_LIMITED` with `Retry-After`, etc.).
  - `_form` validation errors render as root messages; nested detail values are
    formatted recursively.
  - Token failures are classified as signed-out vs network; HTTP 401 retries
    once with a fresh token before session loss; only 403 `FORBIDDEN` triggers
    permission recheck; error response bodies are parsed before invalidation.
  - Request timeouts abort the underlying fetch; 15 s token / 30 s request
    timeouts; `credentials: omit`; normalized MIME checks; strict analytics
    range guard; whitelisted suggestion query params; pending GETs
    aborted/invalidated after every mutation (success or conflict) and on
    session reset.
  - Structured extractors for venue capacity/booking conflicts.

## Proposal, admin and dashboard workflows

- `ProposalDetail.tsx`
  - Decisions send `expected_updated_at`; `WRITE_CONFLICT` (and `BOOKING_STALE`
    for logistics) reloads latest proposal values and asks the reviewer to
    re-check before saving. Reload resets only the conflicting section plus
    clean sections, preserving unrelated dirty drafts.
  - Focus/visibility refresh uses a request-id guard, avoids clobbering dirty
    forms, reports the changed section and refreshes parent lists.
  - Logistics sends the loaded `expected` snapshot; validates ≥1 minute duration
    and max lengths (4000-char note with counter/clear, 1000-char venue).
  - Logo and attachments refetch after mutations; attachment downloads reset
    state on abort/revision so buttons cannot stick on “Downloading…”; list and
    download failures have separate retry actions; abort errors ignored.
  - Audit history labels `document_changed`/`featured_changed`; renders null rank
    as “Not featured”, readable attachment kinds, short hashes and changed keys
    only for update snapshots; deterministic id tie-break sorting.
  - Empty optional strings are hidden while zero numeric values remain visible;
    venue datalist moved outside label for accessible naming.
- `ProposalList.tsx`: added overnight filter and relevance-search disclosure;
  sort omitted/disabled during search; clear filters preserves initial status;
  abort errors ignored; filter-active state uses debounced search too.
- `AdminManagement.tsx`: abort/mounted guards, skeleton only when no data,
  idempotent no-op access responses distinguished, 100-event history cap noted.
- `Dashboard.tsx`: venue trim/fallback; exact `upcomingCursor`; abort guards.
- `App.tsx`/`AuthGate.tsx`: OAuth return hash restored; page headings use `h1`.

## Scheduling, venues and analytics

- `venueSchedule.ts`/`VenueSchedule.tsx`: `movable` gating, active-only schedule
  inventory per backend, canonical registry names in agenda/quick-change,
  strict IST date validation, IST-date `spansDays`, next-day availability
  tooltips, safe `dateShift`. Removed obsolete archived-inventory branches.
- `QuickVenueChange.tsx`: permanent/stale errors offer Refresh schedule instead
  of an infinite retry; clash conflicts list conflicting events; defensive
  equipment access; canonical current venue label.
- `VenueManagement.tsx`: renders blocking booking lists from
  `VENUE_HAS_BOOKINGS`; applies saved revisions locally; version conflict reload
  action; client-side IST day bounds (next-day midnight allowed), positive
  non-overlapping interval validation; midnight hint; fixed Add-venue
  `aria-expanded`; stale feedback clearing; retains data during refetch; removed
  dead capacity-conflict branch.
- `SchedulingSuggestions.tsx`: shows equipment; ordering copy matches backend
  (closest time first, then seat fit); abort guards.
- `time.ts`/`analytics.ts`: strict ISO calendar validation (rejects 2027-02-30
  and non-leap Feb 29), `hourCycle: 'h23'`, parameterized `todayIST`/exact
  `upcomingCursor`.
- `AnalyticsTab.tsx`: applied vs draft range state with dirty-draft protection,
  request generation guards, 15 s timeout, controls remain usable, field-level
  validation errors with aria wiring and clear-on-edit, retry only for retryable
  failures (including `NETWORK_ERROR`/status 0), default-range reset, explicit
  empty state, `aria-busy`, `aria-expanded` groups, focusable daily region,
  stable venue keys from `registered`, server timezone, minute/hour formatting.

## Tests, harness and tooling

- `tests/harness.tsx` mirrors backend mainline: registered venues with
  availability, capacity/active/continuous-availability/normalized clashes,
  `expected`/`BOOKING_STALE`, `expected_updated_at`/`WRITE_CONFLICT` with changed
  state proving reload, preserved overnight answer, active-only schedule
  inventory, `movable` flags, suggestion equipment, idempotent access no-op,
  protected admin/domain validation, strict query/body validation, relevance
  style search over all rows, future-booking venue guards,
  `VENUE_AVAILABILITY_CONFLICT`, `VENUE_NOT_FOUND`, `_form`/`DATABASE_BUSY`
  fixtures, `permissionLost` callback, and dynamic future fixture dates (no date
  time-bomb).
- Unit tests: API/auth/config/navigation/time/analytics/venue-schedule/session/
  next-config; timeout abort, failed-mutation invalidation, 401 body
  preservation, retry/permission classification, real `recheckPermissions`
  paths (authorized first), error-code mapping.
- Browser tests: review/approve/logistics/featured/audit/history, stale decision
  reload with changed status/note, active-only schedule + timing-locked event,
  archived venue visibility in registry, venue availability conflict details,
  analytics validation/busy errors, smart scheduling/equipment, venue registry
  CRUD/availability/focus, desktop + mobile layouts.
- `scripts/check-build-output.mjs` verifies production `.next` excludes
  `/preview` (manifest check) and fixture strings; `npm run test:build` runs it.
- Tooling: Node 24 engines/`.nvmrc`, configurable `HOST`/`PORT` dev/start
  scripts (production start defaults `0.0.0.0`), ESLint 9 flat config, `tsx`
  for TS unit tests, `playwright-core` browser fallback, shared
  `tests/browser-helper.mjs` with `YANTRA_REQUIRE_BROWSER=1` CI fail mode.
- `next.config.ts`: CSP, nosniff, frame deny, Referrer-Policy,
  Permissions-Policy, HSTS; dev-only preview route preserved.
- `src/styles/globals.css`: `prefers-reduced-motion` rules.
- CI `.github/workflows/ci.yml`: Node 24 verify job (lint, typecheck, unit,
  build, build-output check, audit) and browser job against the preview server.
- Security hardening: per-request nonce CSP with `strict-dynamic` and exact
  API/auth connect origins in `src/proxy.ts`; production 404 for `/preview`,
  `/api/*` and dotfiles, 405 for non-GET/HEAD; `Cache-Control: private, no-store`
  and `X-Robots-Tag` on HTML; expanded helmet-style headers and
  `Permissions-Policy`; disabled server/prerender/browser source maps; static
  `public/robots.txt`; `SECURITY.md` policy; unit tests for CSP/header rules and
  an enhanced build-output check rejecting route handlers and source maps.
- Docs: README/AGENTS/.env.example/SECURITY.md updated; backend contract
  references current dev/main at `a5b828d`.

## Verification

- `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`,
  `npm run test:build`, `npm run test:browser` with dev server
  (`YANTRA_REQUIRE_BROWSER=1`), `npm run verify`.

## UI interaction fixes

- Pending GETs are detached rather than aborted on mutation/conflict, preventing
  stuck skeletons and stale shared-cache reuse; reset/401 still aborts all.
- Proposal mutations sync only clean form sections, preserve drafts on
  serialization-only conflicts, cancel stale focus refreshes, and no longer
  cancel in-progress downloads on unrelated mutations.
- `Clear filters` ignores route-provided default status; non-super `#/access`
  redirects with `replaceState`; busy saves disable navigation/refresh/sign-out
  and clear mobile backdrop on resize; Restore no longer clears the Grant draft.
- Scheduling date label wraps only the input; missing venue-options API is
  terminal; overnight conflict times show the end date.
- Venue date changes clear discarded dirty state and stale-date data; saves apply
  returned form/windows immediately; focus returns after save/reload; overnight
  blocking bookings show end date.
- Analytics clears stale validation errors on success, retries status-0 network
  errors, and offers Default range for dirty drafts.
- OAuth clears stale return hashes on hashless/failed sign-in.
- Added API and browser regression tests for these flows.
