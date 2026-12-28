# Windows acceptance evidence, 2026-12-28

Restricted Windows NT 10.0.26300, RTX 4060, Node 24.22.3, Python 3.12.10, Blender portable 4.3.2, system FFmpeg 9.1, packaged 9.0.2, Electron 45.1.0. Relative artifact paths below start at A:\workspace. The checkout at A:\Projects\Cutora had unrelated untracked work and FETCH_HEAD permission denied. Used clean cutora-win and git fetch https://github.com/Hamrez95/Cutora.git main. Verified #68 da75c2c then #69 76f663e and #70 004ca0bc204d9931c0f5738554879fc64dbc9b58. Git credential helper failed in restricted MSYS. GitHub connector published matching Git trees.

## Review and reproduction

- #67 and #68 active Markdown relative link checks and strict schema PASS. Historical status superseded below. No migration of historical plans back into current specs. OpenSpec CLI installed outside the project.
- #65 original weighted sleeves passed actual deformation and endpoint check in addition to normalized skin weights. #66 the old action test could accept Wave as Nod. Negative fixture swapped68 rejected when the fin moved during Nod. The original wave buried the paddle in the body. Initial corrected pose still failed the rendered silhouette check. Final paddles, beats and camera show visible extension. robot70 and robot70b Wave GLBs identical after widening the portrait still. Native, GLB and alpha tests PASS. Full acting, lip sync, human review and cross-version byte reproducibility remain open.
- #69 also repaired stale worker pin after reviewing the diff since 64b5949. Regression FAIL before, PASS 9/9 after. No live authorization attempted.
- #70 additive robot-rig-wave. All previous 32 motion3d entries and catalog metadata matched da75c2c. Original Cutora production use, no raw redistribution. PASS 50 RGBA PNGs, 25 fps, 512 square, qtrle ARGB MOV decoded pixel for pixel, WebP 10 frames, light/dark review candidate70/review.png. Cutora-Assets-04-reviewed.zip 289 indexed files, SHA256 0e3e6f7fd912bb8dc3ad4bb8dee4987588ebe162da833190d881faf3becbb032. Install, repeat, modified-file refusal and remove tests passed in temp. No public release.

~~~powershell
$env:OPENSPEC_TELEMETRY='0'
npm.cmd install --prefix ../spec242 @fission-ai/openspec@2.4.2 --no-audit --no-fund --fetch-retries=1
$env:Path="A:\workspace\spec242\node_modules\.bin;$env:Path"
openspec.cmd list
openspec.cmd validate --all --strict
foreach($n in 'creative-asset-library','windows-release-acceptance'){openspec.cmd status --change $n;openspec.cmd instructions apply --change $n --json}
$b='A:\workspace\blender-4.3.2-windows-x64\blender.exe'
function Invoke-RigProof($name,$dest){& $b -b --factory-startup -t 8 --python-exit-code 1 -P scripts/creative/$name.py -- A:/workspace/$dest}
Invoke-RigProof blender_rig human68
Invoke-RigProof check_rig human68
Invoke-RigProof blender_robot robot70
Invoke-RigProof check_robot robot70
& $b -b --factory-startup -t 12 --python-exit-code 1 -P scripts/creative/render_wave.py -- A:/workspace/robot70 A:/workspace/wave70
$py="$env:USERPROFILE\AppData\Local\Cutora-ReelFactory\win-venv\Scripts\python.exe"
& $py scripts/creative/encode_wave.py ../wave70 ../candidate70
Copy-Item ../cal-runtime/assets-r2 ../assets70 -Recurse
Copy-Item ../candidate70/robot-rig-wave.* ../assets70/motion3d
Copy-Item ../candidate70/motion3d.json ../assets70/motion3d
& $py scripts/creative/bundle.py ../assets70 ../Cutora-Assets-04-reviewed.zip
~~~

Use fresh output paths. Reviewed catalog is in scripts/reel-factory. Recheck hashes before installation.

## Service acceptance

PASS 14 tests plus stronger mixed-speech run 2/2 (local test commit 0fd5b19), typecheck. Rebuild test worker after Forge clears .vite. Four synthetic clips 25/30/24/50 fps, silent and Persian synthetic audio, two tags, three distinct drafts, manual offsets, three timed layers, only draft 1 delivered. Preview 360x640 and final 1080x1920 both 460 frames (18.40 s), decoded PCM equal, sources unchanged, full decode. Visual inspection of layer70.png and story-smoke/test-EgSe0s at 8.5, 10.5 and 12.12 seconds PASS for mixed text and no bleed. Batch story-smoke/batches/3d7ceb88-4753-4a72-a400-0dd2ab72566f. Separate corrected box and clean preview PCM PASS. Local faster-whisper-small cached recognition FAIL for Atlas 60 and Persian words (9d954f8a-2996-448f-ae2d-5e6f179c4c07). Corrections do not establish recognition accuracy.

~~~powershell
$env:CAL_MOTION_TEST='A:\workspace\assets70'; $env:CAL_TEST_DIR="$env:CAL_MOTION_TEST\Cutora-CAL-01";$env:CUTORA_ASSETS=$env:CAL_MOTION_TEST; $env:CUTORA_STORY_TEST_ROOT='A:\workspace\story-smoke';$env:CUTORA_TEST_LAYERS='1';$env:CUTORA_SYNTHETIC_SPEECH='A:\workspace\speech-proof\voice1.mp4';
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vitest/vitest.mjs run tests/reel-factory-history.test.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/creative.test.ts tests/reel-story.test.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts
npm.cmd run typecheck
~~~

## Native gates

- FAIL even with scratch TEMP and TMP set to A:\workspace\ntfs70. node node_modules/vitest/vitest.mjs run tests/folder-studio.integration.test.ts tests/importer.integration.test.ts tests/backup.integration.test.ts yielded 21 passed, 4 skipped, 4 failed (three link EPERM and one junction EPERM). Physical disk backup NOT RUN. Get-Partition -DriveLetter A denied CIM access. Resolve.exe 21.1.2.10 present, edition unknown, handoff and alpha NOT RUN.
- PASS npm.cmd run make from #70 with temporary Forge config using SHA-checked cached Electron ZIP, existing native modules (onlyModules empty), local squirrel-tools 7z. Config restored byte-for-byte. Ran ../rc-004ca0b/check.ps1 from checkout. rc-004ca0b/Cutora-004ca0b-Setup.exe SHA256 BF816C74BC3AEA6B1B3B2E0C1F1B6DD838AE55AAE8211E30C85CF43EFA36A8EB. 7z test, RELEASES, extracted ASAR, worker, motion3d.json, FFmpeg and SQLite SELECT 42 passed. No installer executed.
- FAIL node_modules/electron/dist/electron.exe --user-data-dir=A:\workspace\electron68 --enable-logging=file --log-file=A:\workspace\electron68.log --version and isolated extracted Cutora both exited -2147483645 (0x80000003), no runtime log. Get-WinEvent unauthorized. Common failure before UI, root cause unconfirmed. Normal desktop, real picker, seek, approval screenshots, listening and clean install/upgrade/uninstall NOT RUN.
- Next run the same pinned Electron command with a fresh profile in an unrestricted isolated Windows test desktop, capture Application events, then run the extracted app and reviewed pack with a fresh test library. Leave all acceptance tasks open.
