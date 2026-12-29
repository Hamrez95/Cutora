# Footage quality: local diagnosis, repair and comparable color looks

Owner request 2026-12-29: Codex should identify issues with lighting, color, flicker and apparent image quality while editing, suggest useful corrections, and show selectable looks. Skill: [cutora-footage-quality](../../.agents/skills/cutora-footage-quality/SKILL.md), referenced by direct editor; later CD09/CD11 expose it as scoped app operations and review cards. **Do not wait for the full autonomous editor to perform supervised local previews.** Current helper only prepares a short approved source sample, not the native full-production engine.

## External skills/tools reviewed

| Candidate, primary repo/documentation | Use in Cutora |
|---|---|
| [kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) and [color-grading-skill](https://github.com/kajisho5/color-grading-skill) | Useful typed operation design, scopes, probe → explicit grade → validate, color correction/white balance/LUT/HDR conversion. They do not decide if a clip is cinematic or the grade correct. |
| [XiaoTianFan/deflicker-skill](https://github.com/XiaoTianFan/deflicker-skill) | Candidate for difficult spatial/temporal flicker including HLG. Implements motion-aware processing; benchmark on actual LED banding and moving subject before adoption, inspect dependency/license/provenance and performance. |
| [codex-davinci-editing](https://github.com/LondheShubham153/codex-davinci-editing) | Workflow reference for editable Resolve vs deterministic local FFmpeg; actual installed edition/API and output need proof. |
| [Official FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) and [Resolve color page](https://www.blackmagicdesign.com/products/davinciresolve/color) | Primary source of filter behavior and optional native color workflow. [Studio product details](https://www.blackmagicdesign.com/products/davinciresolve) distinguish advanced temporal/AI noise reduction, super scale etc. |

Do not install third-party code or all skill dependencies blindly. No external skill code copied or executed in this delivery. We use a narrow first-party tested FFmpeg helper and preserve these as candidate references; separately pin/license-review/benchmark an external tool only when the current local path cannot meet the need. No paid license/purchase/cloud upload. If the machine already has authorized Resolve Studio, probe effects and render test separately; do not assume capability or access.

## Selectable looks (all original local numerical recipes, not AI reconstructions)

Original is always shown ungraded. Five optional starter templates: [presets JSON](../../scripts/dev/footage_quality_presets.json).

| Preset | Purpose |
|---|---|
| طبیعی و ملایم / natural | Restrained baseline, for renovation and accurate material color |
| خانه گرم و دلنشین / warm-home | Slight warm lifestyle look; verify material/skin colors |
| محصول شفاف و تمیز / clean-product | Modest contrast and mild sharpness; verify real product color |
| نور کم، روشن و نرم / low-light-soft | Gentle exposure/gamma with mild denoise; watch clipped highlights and lost texture |
| سینمایی خنک و کنترل‌شده / cool-cinematic | Optional cool aesthetic with restrained saturation |

Settings are editable; preview the same moment with original + two or three alternatives, choose per project/brand. Deflicker is functional repair separate from look; never apply to every shot by default. Luma mean and adjacent variation are only coarse triage; dark subject ≠ underexposure, moving camera ≠ flicker. Inspect scopes and actual playback. Correct local LED banding or severe exposure jumps with specialized tested tools only; cannot reconstruct clipped or absent detail. 2x Lanczos is resolution scaling, not AI super-resolution or genuine recovered texture.

## Execute on isolated SDR samples (Python 3 + FFmpeg already installed)

From repo root, set paths to an explicitly authorized 8-bit SDR single-shot sample (up to 30 seconds; create a disposable short working copy when starting from a long clip) and fresh output locations outside Git:

```powershell
python scripts/dev/footage_quality.py inspect "<sample.mp4>" --seconds 10
python scripts/dev/footage_quality.py presets
python scripts/dev/footage_quality.py suggest "<sample.mp4>"
python scripts/dev/footage_quality.py preview "<sample.mp4>" "<fresh-natural.mp4>" --preset natural
python scripts/dev/footage_quality.py preview "<sample.mp4>" "<fresh-warm.mp4>" --preset warm-home
python scripts/dev/footage_quality.py preview "<sample.mp4>" "<fresh-low-light.mp4>" --preset low-light-soft
# only for a verified global luminance flicker:
python scripts/dev/footage_quality.py preview "<sample.mp4>" "<fresh-deflicker.mp4>" --deflicker 5 --preset natural
# explicit manual correction instead of a preset:
python scripts/dev/footage_quality.py preview "<sample.mp4>" "<fresh-edited.mp4>" --exposure 0.25 --gamma 1.05 --contrast 1.03 --denoise
```

If metadata is unknown, the helper refuses to grade unless `--assume-sdr` is explicitly supplied **after verifying** source is SDR. Known HLG/PQ, BT.2020, 10-bit, non-square, interlaced or rotated sources are refused, not silently transcoded; preserve them and use a modern color-managed tool. The helper does not perform native HDR tonemapping, rolling-band removal, temporal optical-flow correction, stabilization or actual AI restoration; advanced capabilities are planned/probed if needed. `--upscale` is optional 2x conventional Lanczos with a size cap; do not default to it. `--preset` and explicit grade values are mutually exclusive; denoise/sharpen/upscale and verified deflicker are separate optional operations.

Each source sample has ffprobe metadata, downscaled signalstats mean/stddev and adjacent delta; output has full decode, normalized frame PTS parity, duration, decoded PCM hash, audio start alignment, dimensions, known color tags, source SHA and exclusive new file checks. Internal filter chain is parameter-bounded, not arbitrary shell; local protocol whitelist. The output is a sample **for review**, not accepted final media. Inspect brightness and clipping, skin and product colors, motion and flicker cadence, no new blur/ghosting/halos. Compare before/after rather than assuming improvement. Store selected look and correction parameters with exact source shot and version; final renderer must separately prove recipe parity.

## Actual local evidence, 2026-12-29

Linux Python 3.12.16 / FFmpeg 7.1.6. Artificial alternating-luminance grayscale clip, 4s / 100 frames, test tone audio: five-frame arithmetic deflicker reduced luma standard deviation **35.0 → 8.24** (~76% in this synthetic fixture) and mean adjacent change **70.0 → 13.72**. Exact decoded PCM, source SHA and timeline preserved. This is not a measurement of real LED banding or general footage quality.

Synthetic dark/noisy test image, 3s / 75 frames: bounded combined exposure, temperature, contrast/gamma/saturation, denoise/sharpen and 2x scaling produced 640x480 from 320x240, mean luma about 99.2 → 125.8; frame count and audio same. No claim details recovered. Five looks rendered from same source, original available, all retained 75 frames and same audio. Guard tests reject HDR/wide gamut, unknown metadata without consent, duplicate output, invalid grade and conflicting preset/manual setting. `python tests/test_footage_quality.py` regression (4 cases including all five previews). No user media, external service, forward model inference or paid license. Native Electron controls and Windows/Fusion acceptance remain open.
