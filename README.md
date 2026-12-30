# YANTRA '27 — Admin portal

An administrator-facing proposal review frontend built with Next.js (App Router), React, TypeScript and the existing Neon Auth SDK. The backend remains the source of truth. This is not the student registration system and contains no parallel database or approval logic.

## Local setup

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Node.js 24 is required (`engines` and `.nvmrc`). Set `NEXT_PUBLIC_API_URL` to the **origin** of the existing Express API (for example `http://localhost:8080`); it must be an origin only, without credentials, path, query or fragment, and HTTPS outside localhost development. Set `NEXT_PUBLIC_NEON_AUTH_URL` to the managed Neon Auth endpoint ending in `/auth` (trailing slash accepted; credentials/query/fragment rejected; HTTPS required in production). These are public frontend settings, not database or OAuth credentials. Register the frontend origin in both the backend CORS allowlist and Neon trusted domains. Enable Microsoft only after its OAuth provider is configured.

The Next.js entry restores a Neon session and then checks GET /api/v1/admin/status. No dashboard or proposal record is shown until the server returns isAdmin=true. Every protected call requests a fresh access JWT from the SDK and sends it as a bearer token with `cache: no-store` and credentials omitted. A 401 retries once with a fresh token before clearing the workspace; token-provider network failures show a retryable error instead of marking the session expired. Only a 403 `FORBIDDEN` response triggers a permission recheck; domain/verification/CORS failures remain auth errors. The current route hash is preserved across OAuth redirects. No JWT, private proposal records, or demo credentials are stored in localStorage.

## Review workflow

- Overview: counts from server pagination totals, pending queue, upcoming approved schedule.
- Proposals: search, status/type/club/overnight/date filters, server ordering, pages. Search is relevance-ranked across all matching proposals. Approved schedule is separate. Rejected proposals are labelled “Changes requested” to match the owner rework flow.
- Detail: submitted fields, restored registration/fee/prize data, contact, event-specific details, private logo and audit history. Submitted information is read-only here. Proposal values refresh on window focus when the form is clean.
- Review: pending, consideration, approve, request changes (rejected). Requesting changes requires a note; reviewer notes are limited to 4000 characters with a counter and clear control. Changing away from a rejected/under-consideration state clears an unchanged reviewer note instead of silently carrying it forward. Decisions send the loaded proposal `updated_at` as `expected_updated_at`; if the proposal changed since it was opened, the decision is refused with `WRITE_CONFLICT`, the latest values reload and the administrator is asked to review again before saving. The backend locks owner edits during review and reopens them only when status is `rejected`; uploads are allowed for 15 minutes after submit/resubmit or while changes are requested, without changing status.
- Logistics: venue (max 1000 characters) and start/end times interpreted in Asia/Kolkata, converted to timezone-bearing ISO, with a minimum one-minute duration. Saves send the loaded booking `expected` snapshot; `BOOKING_STALE` reloads the latest values and asks for review instead of overwriting concurrent changes. The backend keeps the club's overnight answer unless the move changes whether the event ends on a later date. Expected event attendance is display-only; administrators maintain actual room capacity separately in Venues.
- Featured rank: supports zero, positive integer ranks, or clearing with null. Audited as `featured_changed`.
- Attachments and logos refresh after mutations; download failures offer a download retry distinct from attachment-list retry. Audit history labels `document_changed` and `featured_changed` and renders null ranks, attachment kinds, short hashes and only changed snapshot keys on updates.
- Venue conflicts are shown before any explicit force request. Capacity and blocking-booking error details are surfaced. No automatic force or silent retries of destructive mutations.
- A state transition may queue an email through the backend; this interface does not claim email delivery.

The backend locks owner edits while a proposal is under review and reopens them only when an administrator requests changes (`rejected`). The admin portal is read-only for proposals and does not expose owner create/edit/upload actions.

## Faculty-facing usability

- Overview prioritizes pending reviews and the next approved events, with direct links to the full queue and schedule.
- The proposals list has a prominent search and status filter; advanced filters are optional. On small screens, proposals become labeled cards instead of requiring horizontal table scrolling.
- Workspace URLs use hash navigation to support browser history and direct links; opening a proposal preserves the current list's filters and page. Only authenticated administrators are allowed into the workspace, including via direct links.
- The proposal summary provides venue, start time (IST) and expected capacity at a glance. The complete VTOP registration, format, fee and contact fields and authenticated budget/event-description attachment downloads use the existing backend contract. Unsaved review, logistics and rank changes are labeled, and leaving or refreshing requires confirmation.
- Larger text and controls, a keyboard skip link, visible focus, textual status labels, accessible dialogs/regions/expanded states and a `prefers-reduced-motion` rule improve usability without adding third-party UI dependencies.

Existing admin permissions and explicit overlap override remain; the venue registry enforces physical capacity and availability on new assignments. Expected attendance remains read-only. The synthetic preview remains separate from the production bundle: nonce-based CSP and security headers are applied by `src/proxy.ts`/`next.config.ts`, production blocks `/preview`, `/api/*`, dotfiles and non-GET/HEAD page requests, and `npm run test:build` verifies no preview route, API handler, source map or fixture string ships in `.next`.

## Synthetic preview and testing

With the Next.js development server running, open `/preview`. This intentionally isolated demo is clearly marked, uses fictional proposals and an in-memory API that cannot contact the real backend. Query `?role=denied` or `?session=none` for access denial/sign-in fixtures. Reloading resets preview changes. The preview route is only included in development; the production build contains no preview route or fixture records.

```sh
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run test:build
```

`npm run test:build` verifies the production `.next` output has no `/preview` route or fixture records (built via `.next/app-path-routes-manifest.json` and static/server chunk scans). `npm run verify` runs lint, typecheck, unit tests, build and the build-output check.

For browser integration, start the dev server (`npm run dev`) and run `npm run test:browser`. The suite uses the installed `playwright-core` dependency and an installed Chrome/Chromium executable (`YANTRA_CHROME_EXECUTABLE` overrides auto-detection; `YANTRA_BROWSER_DRIVER` can point at another Playwright Core entry). Set `YANTRA_REQUIRE_BROWSER=1` in CI to fail instead of skipping when no browser is available. No real OAuth or private event records are used by the tests.

The preview harness (`tests/harness.tsx`) mirrors the hardened backend contract: it seeds registered venues, checks continuous availability/capacity/clash rules, validates strict queries and bodies, models `expected` logistics snapshots, `BOOKING_STALE`, `expected_updated_at` and `WRITE_CONFLICT`, emits `featured_changed`/`document_changed` audits, returns active-only schedule inventory with `movable` flags, preserves the overnight answer on logistics, returns suggestion equipment, supports idempotent admin access responses, and exposes `_form`/`DATABASE_BUSY` analytics error fixtures.

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, production build, build-output check and production dependency audit on Node 24, plus a separate browser job against the preview server.

Backend contract: https://github.com/Sujal-Mishra/yantra-event-proposal-27/blob/dev/docs/API.md (synced with backend dev/mainline at `a5b828d`, including PR #2/#3). Security policy and headers: [SECURITY.md](SECURITY.md).

Production auth, API hosting, CORS/trusted origins, live administrator identity and full service-to-service staging workflow must be verified prior to deployment.

### Venue planner
The Schedule view defaults to a read-only, date-based Gantt chart in IST. It fetches the authorized `GET /api/v1/admin/schedule` projection, not mock proposal data. Venue and event-type filters, custom hour windows, click-to-review, clash markers, a compact agenda, and the existing upcoming list are available. Cross-midnight bookings are clipped to the selected date; adjacent bookings are not conflicts. Venue labels combine registered inventory and approved legacy proposals. Event blocks show expected participants; inventory rows show configured seating capacity. A hall without configured availability must not be considered available.

The fixture URL `/preview?timeline=demo#/schedule` is an isolated developer-only view with eight sample bookings. It is excluded from the production bundle.

### Venue registry and smart scheduling

The **Venues** workspace connects to the authenticated venue registry API. Record a real hall name, building, seating capacity, equipment and dated IST availability. Client validation rejects out-of-day, overlapping or non-positive windows (next-day `00:00` end is allowed for midnight) before submission. Availability edits protect all approved bookings on the selected IST day, including past-day bookings, and the backend returns the blocking booking list which the UI displays. Saved revisions are applied locally and `VENUE_VERSION_CONFLICT` offers a reload-latest action. Existing approved bookings remain visible even if their venue is unregistered. The Schedule inventory lists active registered rooms only (archived rooms stay in Venue management with an Archived badge); blue track segments show explicitly configured availability, not a promise that a slot is free.

In a proposal's Logistics panel, **Find available slots** searches 1, 3 or 7 days for rooms that fit expected attendance and the existing event duration. Suggestions display room equipment and are ordered closest to the requested time first, then best seat fit. Suggested logistics are drafts only; saving and approval trigger fresh transactional backend validation. Venue edits use the record's latest revision to detect competing changes. No fabricated inventory or fallback mock data is included in the production bundle.

Deploy the additive backend migration and new API first, then the frontend. Browser tests in `/preview` are isolated fixture-only checks.

Right-click an approved bar in Schedule (or press Shift+F10 on the focused bar) to open same-time venue alternatives. The Smart scheduling button in the agenda provides the same action on touch devices; past or longer-than-seven-day events show a disabled “Timing locked” control and do not open the move dialog. Compare capacity, building and equipment and explicitly confirm a different venue. The dedicated venue-change API never modifies event timing or attendance and rejects stale or newly unavailable assignments; stale or permanent move errors offer a refresh-schedule action instead of an infinite retry, while venue clashes list the conflicting events. The chart refreshes after a successful move.

### Analytics

The Analytics tab fetches authenticated aggregate metrics from the server. Choose 1–31 IST event dates to compare proposal status, clubs, declared categories, event types and approved expected attendance. Client validation requires real calendar dates (rejecting dates such as 2027-02-30), and requests use a 15-second timeout with generation guards so stale responses cannot overwrite newer ranges or unsaved date edits. Validation errors are associated with the date inputs; retry is offered only for retryable failures; empty ranges show an explicit empty state; results labels use backend-rounded minute totals. Venue utilization measures occupied configured opening hours without double-counting overlaps and shows unknown/registered/archived availability separately (analytics still includes archived rooms with bookings). Results contain no participant or coordinator records. No test fixtures are imported by production.

See [CHANGES.md](CHANGES.md) for the full frontend hardening changelog.
