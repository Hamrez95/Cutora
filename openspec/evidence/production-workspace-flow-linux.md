# Production workspace flow — Linux evidence

PASS: TypeScript typecheck, Vite renderer build, and 21 focused Vitest tests
(three files: production-flow, production.integration, quick-production-ui).
The integration suite uses a test worker and disposable fixtures; React UI uses
mock IPC. The worker verifies snapshot restoration and three source-linked drafts.
The renderer shows original illustrative sample motion separately from reference
frame sheets. These are not renders of the reference videos or the user's footage.

NOT RUN: native Windows Electron acceptance, real Resolve execution, live Codex
or authenticated calendar/social connections. ICS is an interchange file, not
Google Calendar synchronization or publishing. Quick-preview history and the
production workspace are still separate routes. No media was uploaded.

Commands: `npm run typecheck`; `node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts`;
`node node_modules/vitest/vitest.mjs run tests/production-flow.test.ts tests/production.integration.test.ts tests/quick-production-ui.test.tsx`;
`node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts`.
