<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


## Yantra admin project commands

- Node 24 (`engines` / `.nvmrc`). Use `npm ci`.
- `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npm run test:build`, `npm run verify`.
- Browser tests: run `npm run dev` first, then `npm run test:browser` (uses `playwright-core` and an installed Chrome/Chromium; `YANTRA_REQUIRE_BROWSER=1` prevents silent skips).
- Keep API contracts and error codes aligned with the backend `docs/API.md`; update `tests/harness.tsx` when backend validation/response shapes change.
- Never commit `.env.local`, tokens, or private proposal data; the `/preview` route is development-only and excluded from production builds.
