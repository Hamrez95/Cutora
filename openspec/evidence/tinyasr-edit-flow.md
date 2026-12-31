# Windows local caption and edit flow

Base d0baf2d (#97), feature/tinyasr-edit-flow. Windows, Node 24.22.3, Electron dependency 45.1.0, Python 3.12.10, FFmpeg 9.0.2, Vite 8.3.5, Vitest 5.0.5, OpenSpec 2.4.2. Synthetic media only. The separate Codex provider branch 887cebf has an intermittent Windows cleanup failure and remains outside main.

## Implementation

Telegram TinyASR Persian is an explicit option in the existing caption selector. The app checks for files before enqueue and verifies hashes before WASM execution. The worker passes only mono PCM from the bounded cut and context on stdin, validates timestamped words, and uses a distinct cache key. Whisper remains available. No media upload, account access or remote editing requests. The adapter is shipped as app source. Model files stay external. See [setup and licensing](../runbooks/tinyasr-local.md).

Title, trims, grading and motion are expandable. Applying a suggested style can coordinate grade and caption appearance while preserving manual grades and cut ranges. A new single-story preview opens when ready. Review, approval and the verified delivery folder are available from that preview. Multi-story selection remains explicit.

## PASS and limitations

- 43 focused tests on Windows, including React Happy DOM with mocked IPC, typecheck, renderer build, explicit export and delivery path checks.
- Windows actual Reel Factory service and WASM with synthetic voice1.mp4 (SHA-256 7a5b5086c137e49c40dee944aee500f8ffc2ee53434eb0d6c9c8cee4a6fdbb92), two seconds of preceding silent footage and a six-second speaking cut. Raw first cue misrecognized Atlas as اطراف. The second was correct. The original integration attempt exposed a 40 ms orphan word. Adjusted phrase grouping for short trailing words and repeated the test. Cues at 2520–4120 ms and 5520–6840 ms. Verified the corrected Persian/Latin text in SRT and VTT, subtitle placement at 360px, clean comparison, source hashes and identical decoded PCM. Full decode of the final and both subtitle files. Zero model requests. Three seconds of silent PCM produced no words. Invalid pack and overlong input rejected.
- The first test attempt used the reserved production directory name and was correctly rejected. Reused a dedicated synthetic runtime. A missing typed failure reason was fixed before the final typecheck.
- Artifacts at A:/workspace/story-smoke/batches. Original 3d654fad-3aba-433c-aa33-b2796a76e956, approved revision 061b077a-1456-4e28-a3c5-e011a2f7d564/deliverable-01. The synthetic runtime used the same verified pack as the isolated Electron profile. No installed profile changes.
- NOT RUN native Electron GUI of this revision, full RF10-C accuracy comparison, 50-word timing review, installer, broad regression, live Codex and CD14. Next check the Persian controls and the approval dialog on the normal desktop, then compare the two local engines with timed fixtures.

## Commands

```powershell
$env:LOCALAPPDATA='A:/workspace/rc85/demo-local'
& scripts/reel-factory/install-tinyasr.ps1 -SourceDirectory A:/workspace/cutora-tinyasr-fa
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/tinyasr -Destination A:/workspace/story-smoke/tinyasr -Recurse
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/director-session.test.ts tests/reel-factory-history.test.ts tests/quick-production-ui.test.tsx tests/director-local.test.ts tests/reel-story.test.ts tests/edit-style.test.ts tests/chatgpt-plan.test.ts
$env:CUTORA_STORY_TEST_ROOT='A:/workspace/story-smoke'
$env:CUTORA_PROJECT_ID='tinyasr-fixture'
$env:CUTORA_PROJECT_ATTEMPTS='0'
$env:CUTORA_SYNTHETIC_SPEECH='A:/workspace/speech-proof/voice1.mp4'
$env:CUTORA_TINYASR_TEST='1'
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts -t 'corrects recognized speech' --reporter=verbose
node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts --outDir A:/workspace/cutora-speech-renderer
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

## Windows Electron follow-up · d0d9ef0 · verify/tinyasr-native

Windows desktop, Electron 45.1.0, Node 24.22.3, FFmpeg 9.0.2, Vite 8.3.5. Built the original main, preload, catalog worker and renderer from the #98 merge. A local test driver attached to the test build's BrowserWindow and used the real Persian React controls, preload, IPC, catalog, media protocol and worker. A new isolated profile under %TEMP%/cutora-tinyasr-ui-h4oFa3 contained SHA-verified copies of the four existing synthetic clips. The profile holds the local test driver, native-check.log and 01-style.png through 05-delivered.png. Rebuilt without the test driver after verification.

PASS selected only 1.mp4 using the library checkbox, played the cinematic sample, chose cinematic and Telegram TinyASR, and explicitly built the preview. Preserved the full 14-second cut and fade. The raw first phrase was «کاشف شصت رو انتخاب کردیم». Corrected it to «کاشی Atlas 60 رو انتخاب کردیم» in the actual review form. The second phrase remained «بعد نوبت نصب رسید.». Played and sought the original preview and inspected the revised caption at 1.5 s.

The sticky footer covered style controls and the small player obscured subtitles. A separate scroll area now keeps the footer clear. The focused preview uses a taller player and shows the delivery folder next to the preview controls. A second run had an offscreen approval action. The final run verified the center of every style button, approval and delivery button by hit testing in the original 1406 × 861 renderer. Video height was 362 px.

PASS original approval IPC with a test-only simulated native dialog response. Verified destination, version prefix 03531962b704, default cancel and Persian confirm button. Cancel created no final. Confirm delivered one revised output, with zero remote model requests. Manual native dialog interaction NOT RUN. The original batch stayed preview-only. The final, both previews and SRT/VTT decoded successfully. Identical decoded PCM, full preview hash and all four source hashes checked. The first PCM check exceeded Node's stdout buffer, then passed with an 8 MiB limit.

Root A:/workspace/rc85/demo-local/Cutora-ReelFactory/batches. Original 5ebcfa2d-ac54-4288-9a32-dcbcf0684e3b, reviewed ed88cba2-e939-414a-9506-c7c693bf3c99/deliverable-01. Final SHA-256 249d6d6fee63663329fc3923710ea6948aa4964b132f0af362ecda94e3265097. PASS 35 focused tests and typecheck. The new folder regression initially timed out waiting for the 2500 ms status poll. The test now waits up to five seconds. Full RF10-C, installer, broad regression and CD14 NOT RUN.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

For a manual repeat, use the same isolated profile and synthetic runtime. Do not reuse the test fixture's dialog interception for manual acceptance.

```powershell
$env:LOCALAPPDATA='A:/workspace/rc85/demo-local'
$env:APPDATA=Join-Path $env:TEMP 'cutora-tinyasr-ui-h4oFa3'
$env:CUTORA_PROJECT_ID='tinyasr-native-verify'
$env:CUTORA_PROJECT_ATTEMPTS='0'
& 'A:/Projects/Cutora-director/node_modules/electron/dist/electron.exe' . "--user-data-dir=$env:APPDATA"
```

## Windows desktop · a7cf893 · native approval without interception

PASS on the original Electron 45.1.0 window using the isolated synthetic profile above. The driver used the existing React controls for selection, cinematic sample, video playback, TinyASR, text correction, revised preview and opening the approval dialog. The desktop confirmation was handled interactively by the real Windows message box. No dialog stub or programmatic response was used. Version prefix a35524d87a3d. The initial batch 70f12e91-19d3-4210-95bd-2b39b4ed3e53 remained preview-only. The revised batch cfd9ce7c-b9f5-4bcd-96f7-2b0aaf56ac5e reached delivered with exactly one deliverable-01 and zero remote requests. The folder control was visible. Local evidence in the isolated profile includes native-dialog.log, manual-04-reviewed.png and manual-05-delivered.png. Rebuilt the original application without the test driver.

PASS full FFmpeg decode of both previews, final MP4 and SRT/VTT. Identical decoded PCM across all three videos. Verified the approved preview hash and all four synthetic source SHA-256 values. The two reviewed cues ran at 0.600–2.280 and 3.680–5.000 s. Final SHA-256 249d6d6fee63663329fc3923710ea6948aa4964b132f0af362ecda94e3265097. Earlier raw recognition error remains documented. NOT RUN full RF10-C, CD14, installer and broad regression.

```powershell
$batch='A:/workspace/rc85/demo-local/Cutora-ReelFactory/batches/cfd9ce7c-b9f5-4bcd-96f7-2b0aaf56ac5e'
Get-Content (Join-Path $env:TEMP 'cutora-tinyasr-ui-h4oFa3/native-dialog.log') -Tail 8
Get-FileHash "$batch/deliverable-01/reel.mp4"
& .tools/runtime/ffmpeg/ffmpeg.exe -v error -xerror -i "$batch/deliverable-01/reel.mp4" -f null -
```

## Windows desktop · short cue regression after #99

An explicitly authorized local edit used three SHA-verified copies in a separate profile. No personal media, filenames, transcripts, screenshots or project paths are included here. The original Windows app produced a 19.32 s landscape timeline with three HEVC/AAC inputs at mixed frame rates. PASS cinematic grade, fade, local Persian TinyASR, revised subtitle appearance, cover choice, desktop confirmation and one final. Initial preview FAIL a single 40 ms word flashed before a 440 ms hesitation. Short prefixes now join the following phrase within a bounded gap. Isolated flashes gain reading time within adjacent cue and shot boundaries. PASS repeat with a 1640 ms first phrase. Reopened the existing batch through the UI after a driver selector error during review. The final revision retained all three cuts. No remote requests.

PASS 483 video frames at 1920 × 1080, full video and audio decode, identical decoded preview and delivery PCM, matching source and copy SHA-256, cover decode and all 10 SRT and VTT timestamps compared with the cut-relative plan. NOT RUN word-level accuracy review, RF10-C, CD14, full suite or packaging. Rebuilt the original app without the local driver.

First two test launches lacked rf-win and ghost-native respectively. The next run exposed two fixture path failures on Windows short temporary paths. Resolved the temporary directory in the synthetic fixtures, preserving the worker's strict source check. PASS all 16 tests with an isolated runtime.

```powershell
$env:PYTHONDONTWRITEBYTECODE='1'
$env:CUTORA_REEL_ROOT=Join-Path $env:TEMP ('cutora-phrases-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CUTORA_REEL_ROOT | Out-Null
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/rf-win -Destination $env:CUTORA_REEL_ROOT -Recurse
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/ghost-native -Destination $env:CUTORA_REEL_ROOT -Recurse
$env:PATH=(Resolve-Path .tools/runtime/ffmpeg).Path+';'+$env:PATH
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_chatgpt.py
git diff --check
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
```

## Windows · animated story preview

The user supplied six style references. Sampled frames locally. The longer tutorials use chapter graphics and selective emphasis. Added a local animated phrase style, alternating camera zoom, duration control for sequential cuts and an explicit light and detail option. Moved the phrase editor to the top of the review form. No model calls or new media dependencies. The duration limit remains 15 s per input, at 25 fps. Prior grades and starts are preserved.

FAIL initial inline ASS keyword colouring reordered Persian text on Windows. Replaced inline split runs with a single animated phrase and verified its RTL order on four frames. PASS direct worker preview from a previously approved three-shot plan, 483 frames at 640 × 360, 19.32 s, identical decoded audio and unchanged source hashes. NOT RUN native interaction for these changes, new final export, portrait, caption accuracy benchmark or installer. Initial focused failures included a JSX typo, a stale worker pin and a dynamic style grade regression. Fixed and reran.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts
$env:PYTHONDONTWRITEBYTECODE='1'
$env:CUTORA_REEL_ROOT=Join-Path $env:TEMP ('cutora-phrases-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CUTORA_REEL_ROOT | Out-Null
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/rf-win -Destination $env:CUTORA_REEL_ROOT -Recurse
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/ghost-native -Destination $env:CUTORA_REEL_ROOT -Recurse
$env:PATH=(Resolve-Path .tools/runtime/ffmpeg).Path+';'+$env:PATH
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_chatgpt.py
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

## Windows · 60-second portrait with local story planning

PASS original Electron desktop with isolated profile, ten authorized hash-verified clips, 60 s, camera motion, light correction, TinyASR and a single explicit Qwen3.5:4b local vision request via Ollama. The model returned a shot permutation, title, three chapter labels and three cover headlines. The user brief and selected starts guided the edit. The UI applied the proposal, reviewed the first phrase and chose a cover. The native approval dialog was not intercepted. No remote model calls. PASS one revised final, 1080 × 1920 H264/AAC, 1500 frames, 60.000 s, full decode, matching decoded PCM and all ten source and copy SHA values. Verified 20 SRT/VTT intervals and three PNG designs.

Initial preview had letterboxing, the duration field overlapped the footer, and two cover layouts needed adjustment. Added a blurred portrait background, separated the duration control from the media badge CSS, revised the cover positions and regenerated the three designs locally from the verified final. The original cover preview was approximate. FAIL raw ASR accuracy on several phrases. The separate Whisper comparison required PCM input after a PyAV incompatibility. Its results also contained errors. No word-level acceptance. NOT RUN generative image synthesis, live Codex, installer, CD14 or broad regression. Rebuilt without the local driver. Media and private project data remain outside Git.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts
$env:PYTHONDONTWRITEBYTECODE='1'
$env:CUTORA_REEL_ROOT=Join-Path $env:TEMP ('cutora-phrases-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CUTORA_REEL_ROOT | Out-Null
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/rf-win -Destination $env:CUTORA_REEL_ROOT -Recurse
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/ghost-native -Destination $env:CUTORA_REEL_ROOT -Recurse
$env:PATH=(Resolve-Path .tools/runtime/ffmpeg).Path+';'+$env:PATH
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_chatgpt.py
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```
