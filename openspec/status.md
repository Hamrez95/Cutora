# Cutora: current implementation and handoff

## Windows · Seven-shot recut preview

[Evidence](evidence/recut-70-second-windows.md). PASS original-app history and saved-note recovery, all seven alternate cut proposals, explicit preview approval and a 70-second H.264/AAC preview with 18 TinyASR cues. Full decode passed. Speech accuracy was not manually checked. No final Resolve approval. PASS prior 50 focused Vitest, four Python, Windows Electron smoke, typecheck and strict OpenSpec.

## Windows · Timed review and cut effects

[Evidence](evidence/resolve-story-windows.md). PASS timed notes, Persian local suggestions, cancel and confirm, separate Resolve A2 tap and three derivative sizes. PASS 47 Vitest, 8 Python, typecheck, Vite, 20 OpenSpec. Next verify the merged aspect templates in native Resolve and listen to the mix. NOT RUN full regression, installer or live AI.

## Windows · Amber multi-cut review

[Evidence](evidence/resolve-story-windows.md). PASS Windows Cutora 60 s portrait, 8 sources, 19 disjoint cuts, horizontal framing, 18 reviewed captions, real confirmation, Resolve Fusion DRP and verified MP4. Added cut list and SRT paste, repeated cuts, contrast and hidden subprocess windows. PASS typecheck, 43 focused Vitest, 20 Python, 20 strict OpenSpec checks. NOT RUN listening by ear, installer, separate reimport or multi-aspect acceptance. Next verify T08 with five synthetic sources and the remaining aspect ratios.

## Windows · Cutora → Resolve Studio / Fusion · Amber

[Evidence and commands](evidence/resolve-story-windows.md). PASS native two-clip 16 s portrait edit, TinyASR correction, approval, manual Lua console handoff, editable DRP, H.264/AAC render, restart and verification receipt. PASS focused 40 Vitest, 19 Python and typecheck. Next test five shots and three ratios for T08. NOT RUN external automation, 60 s Amber acceptance, installer or CD14.

## Windows · local visual story and covers on #101

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS original Electron, local Qwen visual suggestion, 10 clips, editable order, chapters and cover titles, 60 s portrait, reviewed revision and native export. PASS 37 focused tests, 17 Python tests, typecheck, 20 OpenSpec checks, full decode, PCM and SHA. Raw ASR contains errors. Next improve speech review, chapter timing and cover frame selection. NOT RUN generative image synthesis, full RF10-C, CD14 or installer.

## Windows · motion and caption review after #100

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS 36 focused tests, typecheck, 16 Python tests, OpenSpec 20/20 and Windows landscape preview with zoom, animated RTL phrase styling and optional grade. Added total duration control, direct caption editing and explicit brightness and sharpening. NOT RUN native UI, portrait and 1080p acceptance of the new effects. Next verify mixed Persian/Latin captions, longer narration and cover options. AI cover generation and story-based shot planning remain open.

## Windows · short caption timing after #99

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS 16 Python tests and an authorized local three-shot desktop edit with mixed frame rates, cinematic grade, Persian TinyASR, a revised cover and outlined captions, native approval and 1080p delivery. Fixed the 40 ms prefix flash and normalized Windows test fixture roots. Verified decoding, PCM, source integrity and subtitle timestamps. NOT RUN word accuracy, full RF10-C, CD14, broad regression or installer. Next compare TinyASR with Whisper on the same timed synthetic speech.

## Windows desktop · TinyASR approval on a7cf893

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS real Windows confirmation without interception in the isolated synthetic profile. One revised delivery, no parent delivery, full decode, matching PCM and source SHA, zero remote requests. Earlier raw brand error corrected in the review form. NOT RUN timed RF10-C, CD14, broad regression and installer. Next compare both local engines on timed fixtures.

## Windows Electron · TinyASR native follow-up after #98

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS Persian Electron application controls, cinematic sample, TinyASR, caption correction, actual worker output, PCM and SHA. Fixed overlapping style buttons, small preview and offscreen approval and delivery controls. PASS 35 focused tests and typecheck. Native confirmation response simulated for the isolated test, with cancellation and version checks. Manual dialog, full RF10-C, installer and CD14 NOT RUN. Next repeat the native dialog manually and compare ASR accuracy with timed fixtures.

## Windows · TinyASR and simplified story editing after #97

[Evidence and commands](evidence/tinyasr-edit-flow.md). PASS 43 focused tests, typecheck, renderer build and Windows synthetic service test with real Telegram TinyASR, corrected Persian/Latin captions, verified approval and publication package, SHA and PCM. Raw brand recognition failed. The optional pinned model is external. Single previews open on readiness, advanced fields are collapsed, suggested looks preserve manual grades and ranges. Native GUI, full RF10-C, installer and CD14 NOT RUN. Next verify the actual isolated UI from selection to delivered folder. The offline Codex branch 887cebf remains separate due to intermittent cleanup EBUSY.

## CD05/CD06 · Windows local drafts after #96

[Evidence](evidence/director-local-drafts.md). PASS Windows Node service and mocked React UI, 30 focused tests and typecheck. Explicit save before preview and recovery of the latest 12 local drafts per library/project, rechecking original hashes. Native GUI, live account, installer, broad regression and CD14 NOT RUN. Next verify the isolated native flow and integrate local Persian TinyASR as an optional engine.

## 2026-12-30 · #94 follow-up

Code 1ea34ac on feature/director-session. PASS Windows Codex 0.180.0 synthetic history recovery after restart, zero model turns. PASS two real Windows service tests for four mixed-rate clips, two Persian tags, manual labels, local speech captions, correction, SRT/VTT, approval and SHA/PCM. PASS 47 focused tests and typecheck. [Evidence and commands](evidence/director-session-windows.md). The earlier empty thread had no durable history. Native multi-clip GUI, authenticated turns, full CD14 and installer NOT RUN. Next address CD03/04 eligibility and confinement, then native tagged UI. Raw Persian ASR still needs correction.

## 2026-12-30 · Director on Windows

Branch feature/director-session, base eca1180, code 1385552. [Evidence, commands and batch IDs](evidence/director-session-windows.md). PASS Windows medium integrity, actual Electron/React with isolated profile, one synthetic video through style, local assistant, preview, cover revision, explicit approval, decode, PCM, SHA, restart and cancellation. PASS 47 focused tests, typecheck, Vite builds and isolated Codex 0.180.0 capability check. FAIL empty-thread resume -32600. A separate initial folder-picker attempt registered an unintended folder. Its isolated scan was stopped and must not be used for tests. NOT RUN live authorization, model turns, full CD14, installer and broad regression. No changes to installed app. Next investigate pinned thread persistence, use the disposable runtime and synthetic catalog for multi-clip native verification. Do not enable live dispatch before CD03–04 account, consent and tool confinement gates.

2026-12-30 after #89 (7912eff). User correction: maintain one original Cutora application. Retire the separate WPF trial from active development. Apply all product work to the existing Electron/React application and shared worker.

Windows 10.0.26300, Electron 45.1.0, FFmpeg 9.0.2. Fixed rejection of explicitly tagged full-range 8-bit 4:2:0 BT.709 HEVC. Convert full to video levels once in the existing scale step before grading. Preserve HDR, rotation and ambiguous full-range rejection. PASS local four-source preview, local speech present, zero editing attempts and full decode via ffmpeg -v error -xerror -i preview-01.mp4 -f null -. No private paths, transcripts or media committed. No final export on user footage. PASS [Windows story commands](evidence/local-director-84.md) 7 tests including full-range fixture, node node_modules/vitest/vitest.mjs run tests/reel-factory-history.test.ts (10), npm.cmd run package with [local cache settings](evidence/rc85.md). Packaged worker hash matches source. FAIL restricted launch still 0x80000003. Next open A:/workspace/rc87/Cutora.cmd on normal desktop, inspect original application and preview history. Original installation untouched.

2026-12-30 [WPF trial](evidence/native-review-89.md) after #88. Cutora-Native.exe works in hidden Windows smoke including real preview and seek. Test-only delivery passed. Full desktop and release acceptance remain open.

2026-12-30 [#87](https://github.com/Hamrez95/Cutora/pull/87) aa9ba7550980b6aea9f30e0395dde31d90ead518. Windows NT 10.0.26300, Electron 45.1.0, Node 24.22.3, Python 3.12.10, bundled FFmpeg 9.0.2. PASS npm.cmd run make with [RC85 settings](evidence/rc85.md), ../rc87/check.ps1 unpack, RELEASES, SQLite 42, ASAR, worker and FFmpeg. A:/workspace/rc87/Cutora-aa9ba75-Setup.exe SHA256 0F6300EE5F4BAB4FD47C290291E0D5236CDF8C4019F1156C8A5301ECE1B55225. FAIL extracted launch 0x80000003 at Low integrity. Installation NOT RUN. Next run Try-Cutora-87.cmd in normal interactive desktop. Local-only synthetic demo in A:/workspace/rc87/Review.html with Export-87.cmd (win-venv/Scripts/python.exe -I -X utf8 export.py). Three decoded previews, zero attempts, cancellation passed. Separate disposable copy with scripted confirmation produced one fully decoded final, opening Explorer mocked. Original demo remains unapproved. Demo launcher is external to installer and requires this PC and its assets70 library.

2026-12-30 after [#86](https://github.com/Hamrez95/Cutora/pull/86) 55a3e16bf31732b84ac382d9d3333c8d9b7c6a4c. Partial CD11 for [#79](https://github.com/Hamrez95/Cutora/issues/79). Approved speech revisions with visible captions include reviewed SRT and WebVTT. Clean exports and manual labels excluded. Windows NT 10.0.26300, Node 24.22.3, Python 3.12.10, FFmpeg 9.0.2 bundled. PASS [story commands](evidence/local-director-84.md) 7 tests including both caption files decoded by FFmpeg and exact expected reviewed times, node node_modules/vitest/vitest.mjs run tests/reel-factory-history.test.ts (10), npm.cmd run typecheck and node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts --outDir A:/workspace/renderer87. Sample A:/workspace/rc85/reviewed87 from batch 90d5fbf4-040c-4008-9823-a2e7183697b5. First cue 2190 ms after a two-second silent shot. Existing RC85 installer predates this feature. FAIL fresh stock electron.exe --user-data-dir=A:/workspace/rc85/profile87 --enable-logging=stderr --v=1 --version exited 0x80000003 with empty stderr. Get-WinEvent Application denied. Next verify native release on normal desktop. Live model NOT RUN.

2026-12-30 [#85 installer and Codex offline evidence](evidence/rc85.md). Extracted worker and 3 synthetic previews passed. Low integrity stock and packaged Electron still fail before UI. Do not mark CD14 or release gates complete.

2026-12-30 [#84](https://github.com/Hamrez95/Cutora/pull/84) merged at 51a7cfb068a5a35ccc4d12386c84b17d71997ad7. Follow-up [project checks](evidence/project-85.md).

2026-12-30 [Local director and grading](evidence/local-director-84.md) after #83. Worker delivery verified, native UI pending.

2026-12-30 [Windows director evidence](evidence/windows-director-83.md) on #82. Offline Codex thread lifecycle passed. Electron launch still blocked.

Migration baseline: main `f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8` (PR #66). This migration changes documentation and OpenSpec tooling only; no new application behavior or Windows verification. Check latest origin/main before implementation. Full unmodified historical records: [816+ line STATUS](evidence/baseline-f7ebf7c/docs/implementation/STATUS.md) and [issue snapshots](evidence/README.md).

## 2026-12-28 · Windows #69 and #70

[Commands, test counts, artifacts and blockers](evidence/windows-70.md). Tested main 004ca0b. PASS Blender 4.3.2 native and GLB, outward Wave, 60 animated thumbnails, v04 pack, service-level speech/overlay story and matching audio, extracted installer payload. FAIL ASR accuracy, hard links and junctions, Electron 45.1.0 launch. Native acceptance remains open.

## What has evidence

| Capability | Evidence and limits | Change |
|---|---|---|
| Media ingest, storage, library and derivatives | Historical import/backup/index/proxy tests and UI samples; 4 Windows failures (hard-link rename/junction EPERM) and 3 independent-disk gates not run. | [media-hardening](changes/media-hardening/tasks.md) |
| Shared stories | #22–#42, actual Windows service-level four mixed-fps synthetic clips, two tags, three plans, timed manual labels at 8.5/10.5 seconds, absent following shot, only approved output; SHA and full decode checked. No native picker/seek acceptance. #58 two/three rows, audio master and 640px rows. | [reel-story-and-review](changes/reel-story-and-review/tasks.md) |
| Persian captions | #21, #34–#39, #61–#62: single clip word variants; shared story editable phrase variants and five phrase styles, audio preserved, timing reuse. Actual local ASR misrecognized some Persian/Latin words; human-corrected reference does not prove ASR accuracy. | [persian-caption-quality](changes/persian-caption-quality/tasks.md) |
| Jobs/caps | #14–#15, #19, #24, #26 and subsequent Windows work: history, attempts, per-video and project reservation work, pause at safe boundary. Check concurrency and full restart recovery; live cloud consent is open. | [workspace-and-job-reliability](changes/workspace-and-job-reliability/tasks.md) |
| Creative pack #49 | #50–#64: 27 2D loops + 32 rigid-node 3D alpha loops plus #70 rig Wave, 60 WebP, three ordered layers, 3 original pilot characters/12 prior motions/20 props/3 scenes; CAL-002, CAL-019 and CAL-020 checked in issue with limits. Offline v03 ZIP 287 verified files; five captions, R03/R05 CLI, four chart styles, 14 SFX/two audio tracks, human listening/GUI open. | [creative-asset-library](changes/creative-asset-library/tasks.md) |
| Actual Blender rig pilot | #65 e8a9e73: 9-bone humanoid programmer/presenter, two IK targets, weighted sleeves, one 50-frame reach/return each; GLB reimport movement and normalized weights passed. #66 f7ebf7c: 5-bone robot, distinct Nod/Wave actions, correct GLB scene export after ACTIVE_ACTIONS duplicated Nod; rigid vertex distances and temporal movement verified. Windows #70 adds a Blender-rendered Wave MOV loop. Full body/face/lip motion remains open. | [creative-asset-library](changes/creative-asset-library/design.md) |
| Resolve | Historical internal Studio 21.1.2.10 operations worked on user PC; external adapter still unverified, manual handoff separate. | [resolve-and-local-production](changes/resolve-and-local-production/tasks.md) |
| Windows package | Windows #70 Squirrel installer build/unpack/checksum/SQLite SELECT 42. Restricted Electron/Chrome exited 0x80000003; actual native UI and clean installation NOT RUN. No public release. | [windows-release-acceptance](changes/windows-release-acceptance/tasks.md) |
| Account / semantic search | Local paths tested; live ChatGPT sign-in, permissions and semantic/local preference goals open. | [model-connection-and-semantic-search](changes/model-connection-and-semantic-search/tasks.md) |

## Current highest priority — D13 (2026-12-29)

[CD01–CD14 tasks](changes/embedded-codex-director/tasks.md) / [#79](https://github.com/Hamrez95/Cutora/issues/79) added at baseline #78 `38ed29f` as a planned change; no runtime behavior, account login or Windows verification performed. First build the in-app Codex-assisted content production workflow (chat, local source/story/motion/subtitle, cover, title/caption/hashtags/description, preview/approval/export). Official app-server protocol, authorization, security, provider budget and native Windows #12 are separate acceptance gates. The direct Codex skill from D12 remains usable as a manual bridge.

**Next execution:** CD01/CD02 scoped source and official protocol capability proof without live account; solve Windows native launch in parallel. Then CD03–CD14 by dependencies. P1 local-engine evolution LE01–LE06 follows CD14 acceptance to reduce reliance and per-job inference via deterministic tools, compact context, selective local models and measured A/B. No new schedule or automatic quota-consuming task. Prior Windows checklist below remains historical/supporting dependency work, not the current feature priority.

## Earlier Windows acceptance sequence (supporting gates)

1. Verify checkout and origin, fetch latest main, preserve dirty work or use isolated worktree. Start with `windows-release-acceptance`. Existing `A:\workspace\cal-runtime\Try-Cutora-61.cmd` is old baseline only. Diagnose blank pinned Electron in normal isolated desktop and record actual evidence; no disabling safeguards. If blocked continue worker/Blender review.
2. Verify the #70 rig Wave in the native picker and compare it with the verified service render. Keep the existing robot-nod identity stable.
3. Exercise native flow: four synthetic clips, tags «خرید کاشی» / «کاشی‌کاری», Persian/Latin speech + silent, three drafts, seek, revise caption and layers, only explicit approved final. Compare preview/export and PCM, originals SHA unchanged; review 360px readability. Record screenshots/video and exact environment.
4. Retest previous permission/hardware failures and real installer from that tested commit. Resolve compatibility independently if installed. Complete remaining OpenSpec tasks by dependencies, verify issue checklists but do not close partial issues.

## Historical implementation evidence

Commands, actual prior PASS/FAIL/NOT RUN, path-specific reports, tests/timings and artifact hashes are in the [full log](evidence/baseline-f7ebf7c/docs/implementation/STATUS.md). Prior Windows paths are historical, do not assume installed files exist. The Linux rig evidence and package are not in Git; reconstruct with scripts. No additional application tests performed during documentation-only migration. Run `openspec validate --all --strict` after edits.

## Development tooling

Graphify local bootstrap verified on Linux at main #67: graphifyy 0.9.131, 148 tracked source files, 1,307 nodes / 3,606 edges, scoped explain/path queries passed. See [runbook](runbooks/graphify-local.md). Windows installation/query and actual token savings not measured. No graph/cache is committed.

## Updating this file

Append concise evidence entries with date, commit/PR, exact command and OS/version, PASS/FAIL/NOT RUN and artifact paths outside Git. Keep current summary accurate and link detailed evidence under openspec/evidence/. Check tasks only when full acceptance is satisfied; keep actual issue open until its scope is complete.

## Windows reference motion · 2026-12-28

Base #71 9107432, local implementation e906b92, refs #49. Windows 10.0.26300, Node 24.22.3, bundled FFmpeg 9.0.2. Same PowerShell environment and fixture paths as [Windows evidence](evidence/windows-70.md), including test worker build. PASS npm.cmd run typecheck and node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/reel-factory-history.test.ts (11). PASS node node_modules/vitest/vitest.mjs run tests/reference-motion.test.ts tests/creative.test.ts (7 with two optional asset checks skipped in that invocation). Robot position moved over 35 mobile pixels at 0.6 vs 1.88 s in both renders. Audio PCM equal. Original media hashes unchanged. Batch A:\workspace\story-smoke\batches\f1d93fc4-f404-4daa-ae4f-2bc83a6450ca. Example and render in A:\workspace\Cutora-Delivery-71. Native GUI NOT RUN. Next use Robot-slide.json on robot-rig-wave in the picker on an isolated normal desktop. Test undo and restore before accepting.

## 2026-12-28 · Local creator workflow research

[Persian decision record, sources and reproduction commands](evidence/creator-direction-2026-12-28.md) for RF04/06/08/10/11, S03–06 and #49. Base #72, probe 4fe131b, Windows 10.0.26300, Ollama 0.40.21. PASS experimental per-step text matching on six comparison and six new synthetic briefs. FAIL automatic trust in image labels, vector-only retrieval and synthetic brand recognition. Logs outside Git under A:\workspace\creator-*.log. Native desktop and actual family footage NOT RUN. No runtime model selection, product requirements or acceptance checklists changed. Next verify native acceptance, then compare tag-only and evidence-backed suggestions on the same timeline including an absent final shot.

## 2026-12-28 · Creator acceptance and shot checklist

PR #74 4bdaa2f moved the #73 findings into eight active proposals, designs, delta specs and task lists. Sixteen acceptance items remain open. Local ef8010d starts RF04/RF06-A on Windows 10.0.26300, Node 24.22.3. In the shared story modal, expand Check shot coverage, choose a template or type one request per line. Matches cover the selected pool, not timeline use or verified visual evidence. Notes are temporary. No new model requests.

PASS node node_modules/vitest/vitest.mjs run tests/shot-evidence.test.ts tests/reel-story.test.ts (7), npm.cmd run typecheck, node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts --outDir A:/workspace/renderer75 and openspec validate --all --strict. Logs A:/workspace/shots75.log, types75.log, render75.log. NOT RUN native GUI. Next verify RTL and editability in the four-source project, missing reveal, restore and no draft mutation. Then attach source time evidence independently of filename matches.

## 2026-12-29 · D11 gap-resolution slice

Base main #75 `0fce1ea`. User chose option 4 (all three alternatives), preference for 3 (motion/animation). Checklist now offers a recording list, metadata-grounded progress-so-far outline (advisory only) and featured original catalog motion suggestions. Explicit choice adds a disclosed layer to one draft, up to 3, not a new factual shot or automatic recut. Worker burns a fixed bilingual concept label at top-safe positioning independently of speech/shot captions; union of visible intervals is frame-aligned and clipped. Existing cuts, original audio and old non-concept overlays remain unchanged. AI-assisted motion generation and actual verified source-time matching remain pending.

Linux Node 24.24.0, Python 3.12, FFmpeg 7.1.6/libass. PASS 14 focused Vitest, 2 optional installed-asset checks skipped, typecheck, renderer build. PASS `test_story_illustration.py`: synthetic alpha fixture and real worker rendering, 640/1280 preview/final, PCM identical, input hash unchanged, label appearance/disappearance confirmed by frame pixels; deliberately mocked only asset resolution for the disposable test (catalog validation remains intact and separately tested). First SRT alignment showed mid-frame text, replaced with explicit ASS positioning and reran successfully. No private media, model request, actual native Windows GUI or user-approved final export in this run. Next verify native checklist and catalog picker with actual pack v04, then grounded source-time evidence and validated local AI motion recipes.

## 2026-12-29 · Windows D11 review after #76

Base 835c2d0, local 5c8a95e. Refs #49, #6, #10. Isolated A:\workspace\cutora77, preserved both dirty checkouts. Windows 10.0.26300, Electron 45.1.0, Node 24, Python 3.12, FFmpeg 9.1. FAIL before fix: #76 changed worker without updating reviewed digest. PASS after reviewing and refreshing it and enforcing the same minimum layer length as TS. No account access. No change to prior rig files. PASS new opt-in design tool using one Qwen3.5:4b local Ollama request on three hardcoded synthetic briefs. Human-reviewed output in src/shared/motion-directions.json. This is development-time direction only. Runtime deterministic recipes add two or three editable disclosed layers, including a moving arrow. No runtime AI requests or new budget bypass. Immediate undo until next edit. Samples are individual thumbnails. Full animation requires story preview.

Commands run with Python environment providing rf dependencies and the following settings (use fresh fixture/output paths for repeat runs).

~~~powershell
$env:CUTORA_REEL_ROOT='A:\workspace\story-smoke';$env:CUTORA_STORY_TEST_ROOT=$env:CUTORA_REEL_ROOT;$env:CUTORA_ASSETS='A:\workspace\assets70';$env:CAL_MOTION_TEST=$env:CUTORA_ASSETS;$env:CAL_TEST_DIR="$env:CUTORA_ASSETS\Cutora-CAL-01";$env:CUTORA_TEST_LAYERS='1';$env:CUTORA_SYNTHETIC_SPEECH='A:\workspace\speech-proof\voice1.mp4';
python scripts/dev/direct_motion.py --allow-local-attempt
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
python scripts/reel-factory/test_story_illustration.py
$env:CUTORA_RECIPE_FIXTURE='A:\workspace\recipes77.json'
node node_modules/vitest/vitest.mjs run tests/motion-recipe.test.ts tests/reel-factory-history.test.ts tests/shot-evidence.test.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/creative.test.ts tests/reel-story.test.ts
python scripts/dev/proof_motion.py ../recipes77.json ../motion77
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.renderer.config.ts --outDir A:/workspace/renderer77
node_modules/electron/dist/electron.exe --user-data-dir=A:\workspace\electron77 --enable-logging=file --log-file=A:\workspace\electron77.log --version
~~~

PASS 15+14 Vitest, 2 Python tests with isolated asset lookup, typecheck, renderer and real pack proof separately. Eight fully decoded outputs under A:\workspace\motion77, matching PCM and source SHA, inspected 360px synthetic frames including bilingual disclosure with captions off. FAIL Electron -2147483645 before UI, no log, Get-WinEvent unauthorized. NOT RUN normal desktop, real GUI approvals, installation, Resolve or improved ASR. Next test actual picker with missing final room on isolated normal Windows, then validated per-project direction, collision checks and R11 product geometry. Product sample is a presenter and sparkle only.

## 2026-12-29 · Direct production and TinyASR
Base #77 `9857fcc`. D12 added separate project-scoped Codex direct-edit skill, [production runbook](runbooks/direct-codex-production.md), and [TinyASR probe](runbooks/tinyasr-local.md) without changing the app runtime. Linux Node 24.24.0 / FFmpeg 7.1.6: official pinned TinyASR WASM and two small fa/en-fa packs really loaded and returned timestamped Persian words on two public licensed single-word samples; both returned empty silence, derived SRT worked and >90s input rejected. Downloaded only outside Git, SHA verification, no model weights bundled. No full mixed-speech or ASR quality benchmark, Windows, installation, real user media or native UI acceptance. Next compare against existing Windows Whisper fixtures and conduct actual authorized direct Codex edit; distribution/license gate stays open.

## 2026-12-29 · CD01/CD02 foundation
Base #80 `fc56a56`. Owner refinement D13.6 reference-driven style: register approved per-brand style (layout regions, subtitle position/colors/size/mode, motion timing/position/version/hash, aspect/pace/color), editable scoped revision and shareable style rather than repeat prompt. Added pure typed validation and revision contracts, not actual in-app or rendered style behavior. CD01 recorded; CD02 incomplete. Added bounded internal JSON-RPC stdio protocol with fail-closed server-request denial, validation, timeout and process-exit handling. Official npm CLI 0.180.0 isolated probe and generated schema; initialize and unauthenticated account/read passed, real thread/start failed -32603 in cloud nested sandbox (socket directory ownership/mode 0700), also with independent 0700 home. No bypass or live auth/turn/model. See [probe commands](runbooks/codex-protocol-probe.md). PASS 10 targeted Vitest, typecheck. Next native Windows official CLI protocol probe; independently implement safe context/credential lifecycle and UI slices with mocked fixture, not false live acceptance.

## 2026-12-29 · D13.7 quality skill and looks
Base #81 `d48e707`. Reviewed color-grading/FFmpeg/deflicker/Resolve skill candidates, implemented project-local cutora-footage-quality skill and guarded FFmpeg SDR preview helper with five editable look presets and diagnostic suggestions. Direct-edit skill calls quality review before rendering. Actual Linux synthetic tests: 4s alternating flicker luma stddev 35→8.24, adjacent mean delta 70→13.72; exact 100 frames, source SHA and PCM. Three-second dark/noisy test, explicit exposure/temperature/gamma/color/denoise/sharpen/upscale verified 75 frames and audio, 640×480 from 320×240, all five looks rendered with preserved PCM. No raw detail recovery claim; reject HDR/HLG/10-bit/unknown without explicit SDR confirmation, no third-party skill execution or user media. See [quality runbook](runbooks/footage-quality.md). Native selector, full render parity and actual footage quality review remain CD09-Q; no model requests or paid services.

## 2026-12-30 · D13.8 simple main-app production route
Base main #90 `0bd871c`. Creator could not start production from one clip. Found (1) local story proposal and IPC validation rejected a single source, (2) persistent absolute batch/history panel covered the media grid, (3) direct creation was hidden among account/model/export options, and content desk opened mandatory manual brief/Resolve planning. Main React app now exposes one-click card editing, explicit selected-video creation and a quick-start path from home/content desk; local single/multi clip draft with defaults, optional color/caption and advanced controls, fixed source snapshot, retained selections through revision refresh, queue-error recovery and nonoverlapping collapsible status. Manual planning and existing advanced flows remain available. No account or model request for the local route. Single clip default uses full supported range up to 15 seconds (not a promise of long-form editing).

Single-story regression initially exposed MP4 metadata reporting 75 frames while only 74 decoded, with the last packet marked discard and 2.96 s duration. Reviewed story worker now forces 25 fps CFR, checks video duration against exact planned range, and updates the reviewed SHA for compatible runtime. Linux actual FFmpeg/Python proof with disposable 3-second audible and silent clips: 75 decoded frames at 640/1920 preview/final, same decoded PCM for each pair, source SHA unchanged, no final before explicit final entry, model attempts zero. Pinned RF common used; unrelated Ghost/ASR imports stubbed, no actual ASR/model or user footage. React app entry DOM tests with fixture IPC: content desk → select single clip → source survives refresh → preview → explicit approve; card override uses only its own clip and queue error retains draft for retry. `happy-dom` pinned dev-only. This is not a native Windows or graphical browser proof. Updated optional Electron smoke to check actual service single-video flow. Native Windows #12 and CD06-UX/CD14 remain NOT RUN here; latest RC must be rebuilt from this commit and tested in the existing main app, not the isolated WPF experiment.

Validation details: Node 24.24.0, Python 3.12.16, FFmpeg 7.1.6. `npm run typecheck`, focused `vitest run tests/quick-production-ui.test.tsx tests/reel-story.test.ts tests/reel-factory-history.test.ts tests/director-style.test.ts` (21 passed), renderer Vite build and production smoke harness build PASS. OpenSpec 2.4.2 all strict 20/20 PASS. Real single-story regression also passed an explicitly confirmed SDR grading sample (synthetic known SDR with incomplete transfer/primaries metadata), including grade comparison and same preview/final PCM; two-/three-row render and two disclosure tests passed. No native Windows/installed runtime or Chromium graphical result: local Chromium executable is unavailable. Actual React event tests use Happy DOM with mocked IPC; actual worker proof uses real FFmpeg separately. On Windows rebuild/update the runtime worker, then execute `npm.cmd run test:production-ui` with `$env:CUTORA_REEL_FACTORY_SMOKE='1'` and native profile; no scope is marked accepted from these Linux checks.

## 2026-12-30 · Fixed editing style previews
Base #91 `52134d1`. Four original silent six-second WebM samples of the same illustrated interior, with local posters, are bundled with the renderer: natural documentary, cinematic, dynamic promo and warm vlog. Sample playback and selecting a presentation preset use no inference or render jobs. The existing explicit build-preview action renders the user's selected footage only on demand. The clips are illustrative, not exact predictions; the worker's single-clip pace depends on the selected range. Regenerate with `python scripts/dev/render_style_samples.py` (Pillow + FFmpeg with libvpx-vp9). No external media or model requests.

## 2026-12-30 · Style selection and rhythm correction
Source review of #92 found that explicit shot seconds override worker pace, so natural and dynamic can render identically for a single clip. Style selection now preserves independent color and manual ranges. Optional, clearly labeled local actions apply a suggested grade or cap long shot lengths at the selected pace, keeping offsets; shortening can remove speech. This is not automatic multi-cut editing. No model or preview is started by these controls.

PASS Linux typecheck, 2 focused style tests, renderer build and real FFmpeg synthetic 8s test: explicit normal/quick both decode 200 frames, explicitly shortened quick decodes 60; source SHA unchanged. Native Windows UI and real footage NOT RUN. Fixed samples remain illustrative, not exact predictions.

## 2026-12-30 · CD03/CD04 security boundary (partial)
[Evidence](evidence/director-security-boundary.md): main-only scoped grants, immutable source checks, revocation on library switch/quit, account observations distinct from entitlement, stronger legacy JWT checks and isolated probe environment. No live provider adapter or dispatch. Linux typecheck and 25 focused tests PASS. Windows and live account/entitlement NOT RUN; CD03/CD04/CD14 remain open.

Probe lifecycle follow-up: bounded inspection before cleanup of the newly created app-owned probe, with refusal on links or unconfirmed child exit. Linux synthetic process restart and link-refusal tests pass; Windows cleanup and actual sandbox enforcement NOT RUN.

## 2026-12-31 · Caption diagnostic after #100
[Local synthetic comparison](evidence/caption-synthetic-diagnostic.md) ran TinyASR fa/en-fa and Whisper small on the same generated 50-word corpus plus silence. Scorer tests PASS. All missed literal Atlas/60. TTS event times are not manual annotations; no human correction time or Windows benchmark was measured. RF10-C remains open; no default backend or shipping decision changed.

## 2027-01-01 · Resolve multi-aspect development
[Linux evidence](evidence/resolve-aspects-linux.md): Amber can now request portrait, landscape or square; package inventory pins linked assets and verification checks it. Focused typecheck, 42 Vitest and four Python tests passed with synthetic fixtures and mocked artwork. Native Resolve reimport/relink and human review NOT RUN; T08 remains open.
