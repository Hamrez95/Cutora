# D13 / #79 · Windows 2026-12-30

Base eca1180 (#93), implementation 1385552. Windows desktop, medium integrity S-1-16-8192, Node 24.22.3, Electron 45.1.0, Vite 8.3.5, FFmpeg 9.0.2, OpenSpec 2.4.2. Isolated worktree A:/Projects/Cutora-director. Original checkout had 34 untracked research files. No installation change, account login, inference or upload.

## PASS · native Electron and synthetic media

- Stock electron.exe --version returned v45.1.0. Verified cached Windows x64 archive SHA256 55EABA17ABFF7B5BBA6C3BBC85068967379024FE742FE9C7FDBA9118922CCBE2 against pinned checksums. Extracted to node_modules/electron/dist, wrote path.txt with electron.exe. Built main, preload and catalog-worker as CJS using Vite SSR with existing configs and renderer with the production config. Launched the actual Electron application with a new user data directory, isolated APPDATA, existing disposable test runtime as LOCALAPPDATA, project director-ui-proof, attempt cap 0. Native window responding with Persian UI. No installer.
- Used a fresh synthetic 2-second 25-fps testsrc2 + sine MP4, indexed using prepareLibrary, CatalogWorkerClient and FolderStudio in a disposable profile. Actual content desk → select video → edit fixture.mp4 → play cinematic sample → choose cinematic. Original grade, offset 0 and duration 2 preserved. Explicit offline Codex check returned local service ready, no account. Applied local «گذار محو», rendered preview, opened cover review and chose frame 37. Revised preview played to 2 s. Explicit native dialog approved only revised output. Status delivered, modelRequests 0. Full FFmpeg decode preview and final, equal decoded PCM, matching preview hash, unchanged source SHA, social.json coverFrame 37, cover.png present. No original delivery.
- After restart, history restored the first draft, cinematic selection, manual range and applied message. Confirmed corrected cover layout, four style cards, sticky preview button and selected-preview label. Cancelled the original approval dialog and checked no output appeared.
- Native synthetic batch root A:/workspace/rc85/demo-local/Cutora-ReelFactory/batches. Original 64c74049-06a7-4c43-9f8b-a9c6bd227514, revised f914f94f-5af6-4958-8076-9e498c36ea2d/deliverable-01. Separate service-only smoke A:/workspace/story-smoke/director-check-xiVZzH, batches 48133fc7-e769-4395-ab6b-e015aade5096 and d9a21390-49e5-41e8-a5cc-e4fc3d712055. PASS local draft restart, stale version and revoked approval rejection, no output before approval, two decoded previews, one decoded final, unchanged SHA and matching PCM.

## FAIL and limitations

- First native picker attempt selected an unintended existing folder. Closed that isolated instance, scan stopped in needs-review with 38 local catalog records. No file changes or uploads. Keep that temporary profile separate. Subsequent proof used a new catalog with one synthetic clip seeded directly, without opening a folder picker.
- Offline Codex 0.180.0 Windows x64 SHA256 1CED3037C27AB68BD7E53E7EF5801293FEA743EC7474B6318D2788C8D0BBF9A2. PASS isolated initialize, account/read null, read-only ephemeral thread start, read, loaded/list, unsubscribe, exit. FAIL --resume after a fresh child with the same isolated home and an empty non-ephemeral thread. thread/resume RPC -32600. No turn replay. Do not infer support for persistent account threads.
- NOT RUN real account, eligibility, live tools, turn, interrupt, quota, multi-clip native speech and motion acceptance, installer, full regression, CD14. LE remains deferred. CD02–CD14 stay open.

## Reproduce

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/codex-protocol.test.ts tests/chatgpt-plan.test.ts tests/reel-factory-history.test.ts tests/quick-production-ui.test.tsx tests/director-local.test.ts tests/reel-story.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/shot-gap.test.ts tests/motion-recipe.test.ts tests/director-style.test.ts
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
$env:CUTORA_CODEX_BINARY='A:/workspace/cli180/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'
node scripts/dev/probe_codex_app_server.mjs "$env:CUTORA_CODEX_BINARY"
node scripts/dev/probe_codex_app_server.mjs "$env:CUTORA_CODEX_BINARY" --resume
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
```

PASS 47 tests in 10 files including Happy DOM with mock IPC, offline framing and auth fixtures. Fixed outdated #92 test to assert #93 opt-in grading. Offline cache-only npm ci missed whatwg-mimetype, resolved by npm.cmd ci --prefer-offline --ignore-scripts --no-audit --no-fund. For the remaining Windows test use the existing [synthetic commands](local-director-84.md) in a separate disposable profile with provisioned runtime. Avoid the native folder picker for automated tests. Next investigate empty-thread persistence against the pinned protocol and test recovery with synthetic history. Keep remote dispatch disabled until eligibility, grants and sandbox enforcement are proven.

## Follow-up · 1ea34ac · Windows

PASS the same --resume command above. The empty thread did not create a durable rollout. A fixed synthetic Persian user message via thread/inject_items materialized the thread without a model turn. Reopened in a fresh process using the same isolated home and thread ID with read-only policy, checked thread/read, loaded/list and unsubscribe. The injected response item was not shown in thread.turns. Verified exactly one synthetic message in the matching isolated rollout. No production credentials or history. Resolved the temporary directory to its canonical path for Windows short aliases. Authenticated recovery NOT RUN.

PASS two Windows service integration tests using bundled FFmpeg 9.0.2 and disposable catalog. Four synthetic clips at 25, 30, 24 and 50 fps, tags خرید کاشی and کاشی‌کاری, three stories, stale approval refusal and single delivery. Separate repeat of the same selection with local Persian speech captions on the first story. Verified timed cues, rendered bright text in the top region, decode, source SHA, PCM and zero editing requests. Raw ASR misrecognized words. The separate correction test verified reviewed cues and SRT/VTT. Multi-clip native GUI NOT RUN.

Artifacts under A:/workspace/story-smoke/batches. Approved 98df83cc-199c-43aa-b522-218622472eef, tagged speech preview 169a8e6f-1ec0-4fef-a6f2-beb30fcb5dfb. PASS 47 focused tests and typecheck above. Reuse the provisioned runtime and test-worker build above, with pinned FFmpeg in .tools/runtime/ffmpeg.

```powershell
$env:PYTHONUTF8='1'
$env:CUTORA_PROJECT_ID='director-tags-proof'
$env:CUTORA_PROJECT_ATTEMPTS='0'
$env:CUTORA_REEL_ROOT='A:/workspace/story-smoke'
$env:CUTORA_STORY_TEST_ROOT=$env:CUTORA_REEL_ROOT
$env:CUTORA_SYNTHETIC_SPEECH='A:/workspace/speech-proof/voice1.mp4'
$env:CUTORA_ASSETS='A:/workspace/assets70'
if ((Get-FileHash $env:CUTORA_SYNTHETIC_SPEECH).Hash -ne '7A5B5086C137E49C40DEE944AEE500F8FFC2EE53434EB0D6C9C8CEE4A6FDBB92') {throw 'Fixture mismatch'}
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts --reporter=verbose
```

## Native multi-clip tagged UI follow-up · df56983 · Windows

PASS on the normal interactive Windows desktop using the original Electron/React Cutora UI, an isolated user-data profile and only the four pre-existing synthetic MP4 fixtures. Selected the two synthetic tags «خرید کاشی» and «کاشی‌کاری» and all four clips. The UI proposed three local drafts: «خرید کاشی», «کاشی‌کاری» and «از انتخاب تا اجرا». Zero model requests. No account sign-in, external upload, folder picker or real media.

Reviewed the first draft («خرید کاشی») with its synthetic speech clip and silent second clip. Corrected the two local Persian caption cues to «کاشی آرتا ۶۰ رو انتخاب کردیم» at 00:00.270–00:02.330 and «بعد نوبت نصب رسید» at 00:03.090–00:05.250. Played the 10-second preview in the app and sought into the captioned interval; the corrected Persian caption appeared on the video. Chose the explicit «تأیید و خروجی همین نسخه» action and the native «تأیید و رندر» confirmation for this one version only. The other two drafts were not approved.

Batch `40e787f8-4092-4e5b-a2cb-b6f151317c9a`; revised delivered item is `deliverable-01`. UI status reported one final output. `status.json` reports exactly one delivered item and `modelRequests: 0`. `input.json` records exactly two selected synthetic cuts in the approved story and the reviewed speech ranges. `captions.srt` and `captions.vtt` both contain the two corrected Persian cues. Artifacts stayed outside the repository.

PASS preview and final full decode with the pinned runtime command `& .tools/runtime/ffmpeg/ffmpeg.exe -v error -xerror -i <file> -f null -`. PASS SHA-256 of all four synthetic input copies matched their recorded hashes. PASS presence of `reel.mp4`, `captions.srt`, `captions.vtt`, `cover.png`, and `story.json`. No originals were modified; no test files or outputs were added to Git. This is a focused native workflow pass, not full CD14/RF12 release acceptance. Picker screenshots, authenticated Codex recovery, context grants, broad motion/cover review, installer, and full regression remain NOT RUN.

Exact focused verification used:

```powershell
$batch = 'A:\workspace\rc85\demo-local\Cutora-ReelFactory\batches\40e787f8-4092-4e5b-a2cb-b6f151317c9a'
$ff = '.tools/runtime/ffmpeg/ffmpeg.exe'
& $ff -v error -xerror -i (Join-Path $batch 'preview-01.mp4') -f null -
& $ff -v error -xerror -i (Join-Path $batch 'deliverable-01/reel.mp4') -f null -
Get-Content (Join-Path $batch 'status.json')
Get-Content (Join-Path $batch 'deliverable-01/captions.srt')
Get-Content (Join-Path $batch 'deliverable-01/captions.vtt')
```
