# TinyASR local evaluation — RF10

Candidate added 2026-12-29. Official [TelegramMessenger model card](https://huggingface.co/TelegramMessenger/TinyASR), [Rust / C / WASM library](https://github.com/dkaraush/tinyasr). The publisher reports Persian-only pack 34.2 MiB and per-word timestamps. English/Persian combined pack is about 30 MB decimal; a recognition session still selects one language, so code-switch accuracy is an experiment, not an asserted feature. Publisher-reported FLEURS Persian WER 5.5%, Common Voice 17 WER 11.7%; not measured by Cutora, no conclusion about superiority to Whisper.

**Distribution gate:** GPL-3.0-or-later with app-store exception; publisher asks distributed applications using the library/models to release source. This isolated private development probe does not bundle them or change the app/license. Review actual license and distribution design before any shipping/integration or public release. Keep artifacts outside Git; no cloud, no account, no private upload. Whisper remains available for the original local flow.

## Optional Persian engine in Reel Factory

For an existing Windows Reel Factory runtime with Node 22.17+ use the explicit setup command below. The setup validates the three pinned artifacts in a separate staging folder and publishes only a fully verified pack. Use the optional -SourceDirectory parameter for previously downloaded files. The new worker and tinyasr.mjs must be adjacent. For the main app, open a story and select Telegram TinyASR from Captions. Missing files disable the option. The runtime repeats the hash checks before decoding. Whisper remains the default speech engine. No model download occurs during editing.

```powershell
& scripts/reel-factory/install-tinyasr.ps1
```

The [pinned revision](https://raw.githubusercontent.com/dkaraush/tinyasr/8bdecc4d2bdd3eb53f3c7961372f8b102ea86dd0/README.md) states GPL-3.0-or-later with a store exception. The [current publisher model card](https://huggingface.co/TelegramMessenger/TinyASR) describes a later Apache-2.0 release. Keep the pinned binaries external and review the exact revision before distribution. See [Windows evidence](../evidence/tinyasr-edit-flow.md).

## Pin and download only the small artifacts needed
Source commit `8bdecc4d2bdd3eb53f3c7961372f8b102ea86dd0`; HF revision `fd84d0d9d53869464859e521b7e783ddae89f056`. The probe enforces exact SHA-256; official LFS OIDs checked.

From PowerShell on the local PC with Node and FFmpeg in PATH, choose an unused external directory:
```powershell
$dest = Join-Path $env:LOCALAPPDATA 'Cutora-ASR-Probe'
if (Test-Path $dest) { throw 'Choose a new unused directory or verify existing artifacts.' }
New-Item -ItemType Directory $dest | Out-Null
$code = 'https://raw.githubusercontent.com/dkaraush/tinyasr/8bdecc4d2bdd3eb53f3c7961372f8b102ea86dd0'
$models = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/fd84d0d9d53869464859e521b7e783ddae89f056/models'
curl.exe -fL "$code/web/tinyasr.wasm" -o "$dest/tinyasr.wasm"
curl.exe -fL "$models/fa.tzf.gz" -o "$dest/fa.tzf.gz"
curl.exe -fL "$models/en-fa.tzf.gz" -o "$dest/en-fa.tzf.gz"
curl.exe -fL "$models/silero_vad.onnx.gz" -o "$dest/silero_vad.onnx.gz"
node scripts/dev/probe_tinyasr.mjs $dest fa "<explicit local sample, <=90 seconds>"
node scripts/dev/probe_tinyasr.mjs $dest en-fa "<same sample>" --srt
```
Do not allow uncontrolled model downloads or replace an existing runtime. The probe only runs local WASM through Node, extracts mono 16 kHz PCM with FFmpeg, returns raw word timing JSON or derived SRT to stdout, rejects wrong model hashes and >90 second inputs; no binary files are committed. Model session uses language fa for both packs. Output from the model requires review.

## Verified feasibility · 2026-12-29
Linux, Node 24.24.0, FFmpeg 7.1.6; single-thread official WASM. Both packs transcribed two independent public Persian pronunciation samples as سلام (punctuation varied), giving bounded word times. Three seconds of generated silence produced no words with both. SRT sample output validated, long input rejected. Timings below exclude model loading and FFmpeg extraction, not hardware benchmark.

| Pack | 2.322s male sample | 1.400s female sample | 3s silence |
|---|---|---|---|
| fa | 0.579s; 0.68–0.88s | 0.374s; 0.44–0.60s | no words |
| en-fa | 0.359s; 0.96–1.20s | 0.255s; 0.60–0.88s | no words |

The timestamps are raw model output, not human-annotated timing accuracy. Samples: [Fa-سلام.ogg](https://commons.wikimedia.org/wiki/File:Fa-%D8%B3%D9%84%D8%A7%D9%85.ogg) (Diako1971) and [Salām.ogg](https://commons.wikimedia.org/wiki/File:Sal%C4%81m.ogg) (Roozitaa), CC BY-SA 4.0, resampled only in memory. No speech files stored in repository.

## Next acceptance
On actual Windows use exactly the same speech samples as the current Whisper small/medium/turbo tests, including the synthetic mixed Persian/Latin sentence, pauses, silence, ≥50 timestamped words and a range of realistic speech/noise conditions. Report normalized WER/CER, exact names/numbers, word-start errors, correction time, CPU/GPU memory and end-to-end speed including model load and decode. Compare selected transcript outputs after cuts and reorder, SRT/VTT and 360px readability. Keep the existing backend selectable and do not claim TinyASR is better from a one-word smoke test. If quality or licensing fails, retain current approved local backend.
