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
