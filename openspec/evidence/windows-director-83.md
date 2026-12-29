# Windows director checks • 2026-12-30

Base 2da3994 (#82), [director #79](https://github.com/Hamrez95/Cutora/issues/79). Windows NT 10.0.26300 restricted session, Node 24.22.3, Python 3.12, FFmpeg 9.1. Working directory A:\workspace\cutora77.

- PASS npm.cmd install --prefix ../cli180 @openai/codex@0.180.0 --no-audit --no-fund --ignore-scripts. $bin=(Get-ChildItem ../cli180 -Recurse -Filter codex.exe | Select-Object -First 1).FullName then node scripts/dev/probe_codex_app_server.mjs "$bin" *> ../codex83c.log. Isolated initialize, account/read null, ephemeral read-only thread created, listed and unsubscribed. Zero turns. Live account, permission enforcement during real turns, resume and entitlement NOT RUN.
- FAIL Start-Process node_modules/electron/dist/electron.exe -ArgumentList '--user-data-dir=A:\workspace\electron83','--enable-logging=file','--log-file=A:\workspace\electron83.log','--version' -WindowStyle Hidden -PassThru. Exit 0x80000003 before log creation. Get-WinEvent Application denied. Normal interactive desktop, actual editor, screenshots, installer acceptance NOT RUN. Next run identical pinned binary from normal desktop with crash log collection. No security bypass.
- FAIL then PASS python tests/test_footage_quality.py (6). Legacy Windows stdout failed on Persian preset names. ASCII-safe JSON preserves decoded content. Verified rejection of generated PQ 10-bit and rotated MP4. No real LED banding claim.
- PASS node node_modules/vitest/vitest.mjs run tests/codex-protocol.test.ts tests/director-style.test.ts tests/reel-factory-history.test.ts (17).

## Synthetic speech only

Run node scripts/dev/probe_tinyasr.mjs ../tiny83 fa ../speech-proof/voice1.mp4 and repeat with en-fa and voice3. Compare python ../tiny83/whisper.py ../speech-proof/voice1.mp4 and voice3 (cached small CPU int8 beam 3 VAD, local 16 kHz PCM via FFmpeg because direct PyAV failed). JSON and metrics.txt in A:\workspace\tiny83. Last successful runs only. Both Piper variants 6.219 s. Reference کاشی Atlas 60 رو انتخاب کردیم بعد نوبت نصب رسید. Whitespace Levenshtein errors per ten words, اطلس and شصت mapped to Atlas and 60, punctuation retained. First/last word bounds in seconds, no ground-truth alignment. Peak working set MiB sampled every 30 ms excluding child processes, real Python interpreter used to avoid launcher measurement.

| Engine | Errors 1/3 | Decode s 1/3 | Bounds 1 / 3 | Peak MiB 1/3 |
|---|---|---|---|---|
| Tiny fa | 2/3 | 1.58/1.37 | 0.60–4.92 / 0.52–5.00 | 220/220 |
| Tiny en-fa | 5/6 | 0.88/0.90 | 0.60–5.20 / 0.60–5.24 | 172/172 |
| Whisper small | 10/7 | 1.84/1.91 | 0.27–5.25 / 0.30–5.26 | 691/691 |

Timing includes PCM preparation for Whisper. No production switch. Brand and number errors remain. Broader natural speech and distribution review required per [TinyASR runbook](../runbooks/tinyasr-local.md). No models bundled.
