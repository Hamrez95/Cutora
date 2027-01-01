# Amber · Windows Resolve Studio 21.1.2.10

## Native Windows

PASS original Electron/React Cutora in isolated profile with two existing synthetic clips. The test driver used the real UI to select clips, set 16 seconds, reorder shots, select Amber and TinyASR, edit the story title and correct the Persian cue with mixed Latin text. The native confirmation was clicked in Windows. The parent remained preview-only. The reviewed revision built its own package with two ProRes/PCM shots, three alpha titles, HTML sources, SRT, VTT and a fixed Lua template. No remote requests.

PASS copied the generated command from Cutora and pasted it manually into the in-app Resolve Lua console (F6). Resolve saved a new project, four video tracks with 2/1/0/2 items, Fusion transforms, a DRP and an MP4. The V3 shot-heading track was empty on this fixture. Verified a Persian/Latin caption and amber emphasis visually. FFprobe reported 1080×1920, H.264, AAC, 400 frames, 16.000 s. Full decode succeeded. External scripting was unavailable, so the handoff requires a user action in Resolve.

PASS after rebuilding without the test driver, recovered the reviewed package through history. The actions were visible with the preview open. The verify button decoded audio and video, checked the DRP header, duration, dimensions, approved story hash and frame count, wrote verified.json and opened Explorer. The package was made before the later preview slide and cover changes. Those changes were tested with a separate synthetic worker fixture.

- Project SHA-256 `ba824c6cf6e7239bd2ec3a525373caa9f611c8155085e65b8842cfd512cbcfbf`
- Video SHA-256 `8a6c0f325df260e726e0af461158bc3a2e7850ccfd66afe71fd80a9368ede603`
- Local artifacts under `%LOCALAPPDATA%\Cutora-ReelFactory\batches\bbd6f4de-0f42-4fd5-92f4-907d17802e0e\deliverable-01` in the isolated runtime. Keep the folder with its linked media. Fusion motion and layer timing are editable. Persian text is rasterized into alpha clips, with editable text in Cutora and HTML sources alongside the project. Each shot is a graded portrait intermediate.

## Checks

PASS typecheck, Vite build, 40 focused Vitest cases (including mocked IPC/React), 17 worker tests and two synthetic end-to-end worker tests. The existing single-story fixture initially failed with source-changed on the Windows short temp path. Resolved the path before hashing and reran successfully. PASS OpenSpec strict validation and diff check.

NOT RUN full regression, packaging, 60 s Amber production, five-clip round trip, horizontal/square Fusion exports, independent project reimport, external automation, CD14. Follow up with a five-clip project including a manual heading on V3 and a separate render for each supported aspect.

## Reproduction

Use a Windows Reel Factory runtime with Chrome, Playwright, local FFmpeg and the optional ASR model installed. In Cutora choose one story, total duration, Resolve and Fusion · Amber, captions and preview. Review the captions, build a revised preview and confirm the package. Open a project in Resolve, use F6 and paste the copied command in Lua. After rendering, verify from Cutora.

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
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_single_story.py
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

## Windows · 60 s multi-cut Amber production

PASS original Electron UI in an isolated local profile. Eight verified working copies matched camera originals by SHA-256. Selected footage, Amber, 19 non-overlapping ranges, horizontal framing, six headings and TinyASR, revised the last shot and applied timed SRT in the review dialog. 1500 frames at 25 fps. Selected a frame near the end for the cover. Two earlier short previews were left unapproved. No media or identifiers are included here. No uploads.

PASS direct-source local Whisper and TinyASR comparison, plus comparison of all 19 preview audio ranges to camera PCM at 16 kHz. The preview had zero measured lag and minimum normalized correlation 0.999. Corrected obvious recognition errors and omitted uncertain fragments. NOT RUN direct human listening. Word-level accuracy remains unverified. Windows console flashes observed during initial renders. Added CREATE_NO_WINDOW for local probes and media subprocesses. The revised worker ran in the local UI. The last CSS changes need visual verification.

PASS focused 43 Vitest and 20 Python tests. The new fixture initially failed typecheck on an incomplete media mock. Fixed the fixture and reran typecheck and focused tests. Added synthetic repeated-cut, overlap, framing, SRT timing and silent-shot rejection cases. T07 and T08 multi-aspect acceptance remain open.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts
# Use the isolated RF and FFmpeg setup above.
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_chatgpt.py
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_single_story.py
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```

PASS native Windows confirmation for the reviewed edit. Cutora generated the package, the copied command ran in Resolve Studio 21.1.2.10 via its internal Lua console, and the DRP and video were saved. V1 19, V2 1, V3 6, V4 18. Cutora verification decoded the output and recorded both SHA-256 digests. FFprobe confirmed 1080×1920 H.264 at 25 fps, 1500 frames, 60.000 seconds and AAC. Final camera PCM comparison also showed zero measured lag across 19 ranges, minimum correlation 0.999. All original and working-copy hashes matched after export. The delivery copy includes all 44 linked MOV files, HTML, subtitle sources and cover. NOT RUN separate DRP reimport, installer, full regression or horizontal/square exports.

## Windows · Timed review and cut audio

PASS original Electron with isolated profile and two synthetic clips. Paused at the first phrase, saved a timed note, saw the proposed replacement before staging it and selected a cut tap. Cancel preserved the proposed edits. Confirmation produced a separate revision. Resolve Studio 21 created a 400-frame DRP and MP4 with one A2 clip at frame 275. Verified both files and decoded square, landscape and reduced portrait copies via the main service. The copies retained the full frame and audio. After merging #105, reopened the synthetic revision in the rebuilt interface, reached the comment button without scrolling and verified the three output choices appeared after checking the package.

PASS separate local audio comparison on a 60 s export using the same synthesized tap and FFmpeg mix. 18 of 18 boundaries matched, normalized sample peak 0.677. Original video hash matched. NOT RUN listening by ear, native rendering of the merged multi-aspect templates, live AI, full regression or installer. The assistant uses local phrase rules and stores other notes for manual review.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/quick-production-ui.test.tsx tests/reel-factory-history.test.ts tests/director-session.test.ts tests/edit-style.test.ts tests/reel-story.test.ts tests/resolve-assets.test.ts
$env:PYTHONDONTWRITEBYTECODE='1'
$env:CUTORA_REEL_ROOT=Join-Path $env:TEMP ('cutora-phrases-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CUTORA_REEL_ROOT | Out-Null
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/rf-win -Destination $env:CUTORA_REEL_ROOT -Recurse
Copy-Item -LiteralPath A:/workspace/rc85/demo-local/Cutora-ReelFactory/ghost-native -Destination $env:CUTORA_REEL_ROOT -Recurse
$env:PATH=(Resolve-Path .tools/runtime/ffmpeg).Path+';'+$env:PATH
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_single_story.py
& A:/workspace/rc85/demo-local/Cutora-ReelFactory/win-venv/Scripts/python.exe -m unittest discover -s scripts/reel-factory -p test_resolve_aspects.py
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate --all --strict
git diff --check
```
