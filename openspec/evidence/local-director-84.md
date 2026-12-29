# Windows story presentation • 2026-12-30

Base [#83](https://github.com/Hamrez95/Cutora/pull/83) 409367b125f5defedaebf3e82fd8f811306ef584. Windows NT 10.0.26300, Node 24.22.3, Python 3.12, FFmpeg 9.1 (fixtures also bundled 9.0.2). [#79](https://github.com/Hamrez95/Cutora/issues/79) remains open. Isolated checkout A:\workspace\cutora77.

PASS in PowerShell

```powershell
python scripts/dev/graphify_local.py
python scripts/dev/graphify_local.py explain validateStories
$env:PYTHONUTF8=1
$env:CUTORA_REEL_ROOT='A:\workspace\story-smoke'
$env:CUTORA_STORY_TEST_ROOT=$env:CUTORA_REEL_ROOT
$env:CUTORA_ASSETS='A:\workspace\assets70'
$env:CAL_MOTION_TEST=$env:CUTORA_ASSETS
$env:CAL_TEST_DIR="$env:CUTORA_ASSETS\Cutora-CAL-01"
$env:CUTORA_TEST_LAYERS='1'
$env:CUTORA_SYNTHETIC_SPEECH='A:\workspace\speech-proof\voice1.mp4'
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts *> ../build84.log
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/reel-story.test.ts *> ../story84.log
Get-Content ../story84.log -Tail 8
node node_modules/vitest/vitest.mjs run tests/director-local.test.ts tests/motion-recipe.test.ts tests/shot-gap.test.ts
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts --outDir A:/workspace/renderer84
```

7 service/story tests and 4 local tests across two matched local files. One synthetic suggestion, presentation edits and no second dispatch. Real catalog worker SQLite, four mixed-rate clips, Persian tags, silent and synthetic speech, three preview files, time-varying overlays, SHA checks, one selected export, decoded PCM equality and full decode. Separate speech fixture uses manually corrected cues, separate clean version and locked cut. New revision gets a new batch, requires fresh approval and preserves its parent. No paid calls.

- A:\workspace\story-smoke\batches\23baf46b-6ac2-4d1f-b528-8cad974c6611\deliverable-01 contains reel.mp4, cover.png and social.json plus plan. Frame 10 comparison encoded by the same graph before text and overlays. Thumbnail cards are approximate.
- A:\workspace\story-smoke\batches\59cda17b-be3c-409f-9cc2-3bd6e9096ed5\deliverable-01 contains corrected top caption. First attempt with alignment 8 placed text at left center. Measured libass force_style SSA values 6, 10 and 2 for top, middle and bottom. Corrected and tested real bright pixel bounds for top in preview and export. Inspected both exports as 360x640 frames at A:\workspace\verified-<batch-id>.png.
- NOT RUN native GUI, installer, live account, real-world color accuracy. Next verify actual interactive selection and revision on unrestricted desktop. No claims of complete chat, persistent conversation, full brand controls, upscaling or automatic look analysis in renderer.
