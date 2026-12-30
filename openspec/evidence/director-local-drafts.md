# CD05/CD06 local draft recovery on Windows

Base b5f9be6 (#96), branch feature/director-local-drafts. Windows, Node 24.22.3, Electron dependency 45.1.0, Vitest 5.0.5, OpenSpec 2.4.2. The original Electron app now offers explicit save in the advanced story editor and a saved drafts list beside Reel Factory history, even without selected media. Local messages are associated with the target story. Changing target clears the unsent brief.

Snapshots are stored in the app profile under director-drafts, partitioned by library and project. Content hashes identify immutable versions. A verified partial is published without replacing previous snapshots. The latest 12 are listed, with unreadable records reported. Save and restore resolve each catalog ID, verify size and full SHA-256 and validate the story, message and time ranges. No raw source paths, jobs or approvals are stored in snapshots.

PASS Windows Node service fixtures and React Happy DOM with mocked IPC. The first UI run exposed a missing entry when selection was empty. Moving it beside history fixed the recovery test. Typecheck initially failed on an inferred array type, fixed by using FolderMedia[]. PASS 30 focused tests on this isolated branch. No model calls, sign-in or uploads.

```powershell
npm.cmd ci --prefer-offline --ignore-scripts --no-audit --no-fund
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/director-session.test.ts tests/reel-factory-history.test.ts tests/quick-production-ui.test.tsx tests/director-local.test.ts tests/reel-story.test.ts
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate embedded-codex-director --strict
git diff --check
```

NOT RUN native Electron GUI, live accounts, installer, broad regression and CD14. Next verify save/restart/reopen in an isolated synthetic Windows profile, then review the local subtitle engine and editing controls. The independent Codex probe cleanup follow-up is on feature/director-offline-session.
