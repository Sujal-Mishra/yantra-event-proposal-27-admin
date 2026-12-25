# YANTRA '27 — Admin portal

An administrator-facing proposal review frontend built with Next.js (App Router), React, TypeScript and the existing Neon Auth SDK. The backend remains the source of truth. This is not the student registration system and contains no parallel database or approval logic.

## Local setup

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to the **origin** of the existing Express API (for example http://localhost:8080) and `NEXT_PUBLIC_NEON_AUTH_URL` to the managed Neon Auth endpoint from the existing Yantra branch. These are public frontend settings, not database or OAuth credentials. Register the frontend origin in both the backend CORS allowlist and Neon trusted domains. Enable Microsoft only after its OAuth provider is configured. Production uses verified institutional OAuth credentials and HTTPS.

The Next.js entry restores a Neon session and then checks GET /api/v1/admin/status. No dashboard or proposal record is shown until the server returns isAdmin=true. Every protected call requests a fresh access JWT from the SDK and sends it as a bearer token. Unauthorized responses clear the workspace. No JWT, private proposal records, or demo credentials are stored in localStorage.

## Review workflow

- Overview: counts from server pagination totals, pending queue, upcoming approved schedule.
- Proposals: search, status/type/club/date filters, server ordering, pages; approved schedule is separate.
- Detail: submitted fields, contact, event-specific details, private logo and audit history. Submitted information is read-only here.
- Review: pending, consideration, approve, reject. Rejection requires a note.
- Logistics: venue and start/end times interpreted in Asia/Kolkata, converted to timezone-bearing ISO. Expected event attendance is display-only; administrators maintain actual room capacity separately in Venues.
- Featured rank: supports zero, positive integer ranks, or clearing with null.
- Venue conflicts are shown before any explicit force request. No automatic force or silent retries of destructive mutations.
- A state transition may queue an email through the backend; this interface does not claim email delivery.

The club-side proposal editing policy is intentionally unchanged in this work. Eliminating edits after submission is a separate backend task.

## Faculty-facing usability

- Overview prioritizes pending reviews and the next approved events, with direct links to the full queue and schedule.
- The proposals list has a prominent search and status filter; advanced filters are optional. On small screens, proposals become labeled cards instead of requiring horizontal table scrolling.
- Workspace URLs use hash navigation to support browser history and direct links; opening a proposal preserves the current list's filters and page. Only authenticated administrators are allowed into the workspace, including via direct links.
- The proposal summary provides venue, start time (IST) and expected capacity at a glance. The complete VTOP registration, format, fee and contact fields and authenticated budget/event-description attachment downloads use the existing backend contract. Unsaved review, logistics and rank changes are labeled, and leaving or refreshing requires confirmation.
- Larger text and controls, a keyboard skip link, visible focus, textual status labels and reduced-motion support improve usability without adding third-party UI dependencies.

Existing admin permissions and explicit overlap override remain; the venue registry enforces physical capacity and availability on new assignments. Expected attendance remains read-only. The synthetic preview remains separate from the production bundle.

## Synthetic preview and testing

With the Next.js development server running, open `/preview`. This intentionally isolated demo is clearly marked, uses fictional proposals and an in-memory API that cannot contact the real backend. Query `?role=denied` or `?session=none` for access denial/sign-in fixtures. Reloading resets preview changes. The preview route is only included in development; the production build contains no preview route or fixture records.

```sh
npm run typecheck
npm run build
```

For the browser integration check, set YANTRA_BROWSER_DRIVER to the absolute path to Playwright Core's index.mjs and YANTRA_CHROME_EXECUTABLE to an installed Chromium/Chrome executable. Run the Next.js dev server at localhost:3000, then `npm test`. No real OAuth or private event records are used by the test.

Backend contract: https://github.com/Sujal-Mishra/yantra-event-proposal-27/blob/dev/docs/API.md

Production auth, API hosting, CORS/trusted origins, live administrator identity and full service-to-service staging workflow must be verified prior to deployment.

### Venue planner
The Schedule view defaults to a read-only, date-based Gantt chart in IST. It fetches the authorized `GET /api/v1/admin/schedule` projection, not mock proposal data. Venue and event-type filters, custom hour windows, click-to-review, clash markers, a compact agenda, and the existing upcoming list are available. Cross-midnight bookings are clipped to the selected date; adjacent bookings are not conflicts. Venue labels combine registered inventory and approved legacy proposals. Event blocks show expected participants; inventory rows show configured seating capacity. A hall without configured availability must not be considered available.

The fixture URL `/preview?timeline=demo#/schedule` is an isolated developer-only view with eight sample bookings. It is excluded from the production bundle.

### Venue registry and smart scheduling

The **Venues** workspace connects to the authenticated venue registry API. Record a real hall name, building, seating capacity, equipment and dated IST availability. Existing approved bookings remain visible even if their venue is unregistered. The Schedule includes active registered rooms with no bookings; green track segments show explicitly configured availability, not a promise that a slot is free.

In a proposal's Logistics panel, **Find available slots** searches 1, 3 or 7 days for rooms that fit expected attendance and the existing event duration. Suggested logistics are drafts only; saving and approval trigger fresh transactional backend validation. Venue edits use the record's latest revision to detect competing changes. No fabricated inventory or fallback mock data is included in the production bundle.

Deploy the additive backend migration and new API first, then the frontend. Browser tests in `/preview` are isolated fixture-only checks.

Right-click an approved bar in Schedule (or press Shift+F10 on the focused bar) to open same-time venue alternatives. The Smart scheduling button in the agenda provides the same action on touch devices. Compare capacity, building and equipment and explicitly confirm a different venue. The dedicated venue-change API never modifies event timing or attendance and rejects stale or newly unavailable assignments. The chart refreshes after a successful move.

### Analytics

The Analytics tab fetches authenticated aggregate metrics from the server. Choose 1–31 IST event dates to compare proposal status, clubs, declared categories, event types and approved expected attendance. Venue utilization measures occupied configured opening hours without double-counting overlaps, and shows unknown availability separately. Results contain no participant or coordinator records. No test fixtures are imported by production.
