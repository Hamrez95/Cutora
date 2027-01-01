# Content desk and alternate cuts

Baseline ab8c6b3, Windows, Electron 45.1.0. The desk owns the sequence from selection to preview, review and export. Library selection hands off to the desk. Project planning, history and drafts remain accessible. The review surfaces the latest saved note and offers a separate preview. A plural or whole-video request targets eligible shots across the story. A single cut request uses the time of the note. Local scoring runs only after approval. The worker avoids the previous range where possible, preserves shot length and reuses locked ranges for approval. Repeated sources and simultaneous layouts require manual changes.

PASS 50 focused Vitest cases including library handoff, last-frame Persian note, cancellation, explicit preview approval and separate export approval. PASS four Python selection tests including actual synthetic motion and locked recut checks. PASS TypeScript, Vite, strict OpenSpec and diff check. Updated worker digest after the pin test detected the new script. The default Python alias and plain Python lacked the required runtime. Used the existing isolated venv.

PASS Windows Electron automated production smoke with a disposable catalog, synthetic tagged clip, automatic preview, cancelled recut, approved export and original hash check. Fixed the old fixture selector which assumed one card despite two matching sources. Used the existing Electron binary after the npm launcher attempted a download. This harness uses test IPC. The original app opened with four synthetic clips. The native picker initially registered a camera folder in a disposable profile and began indexing. Closed that window and seeded a fresh synthetic catalog through FolderStudio. Windows UI automation then failed to acquire foreground focus. NOT RUN manual end-to-end desk approval, personal recut, Resolve package verification, full regression and installer.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts tests/resolve-assets.test.ts
$env:CUTORA_REEL_ROOT=Join-Path $env:LOCALAPPDATA 'Cutora-ReelFactory'
& "$env:CUTORA_REEL_ROOT/win-venv/Scripts/python.exe" -m unittest discover -s scripts/reel-factory -p test_chatgpt.py -k StorySelectionTests
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts
$env:CUTORA_REEL_FACTORY_SMOKE='1'
$env:CUTORA_PROJECT_ID='desk-smoke'
$env:CUTORA_PROJECT_ATTEMPTS='0'
& node_modules/electron/dist/electron.exe tests/electron-production-smoke.cjs
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

Use a disposable LOCALAPPDATA with the existing local runtime for the smoke. Next verify a multi-clip recut in the original desktop app, listen to the new captions and compare the previous preview in history.
