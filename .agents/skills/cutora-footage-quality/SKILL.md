---
name: cutora-footage-quality
description: Inspect and improve selected local video footage for exposure, color balance, lighting flicker, noise, sharpness and apparent resolution; suggest and render comparable grade presets before a Cutora edit. Use for footage restoration or grading, not generative reconstruction or remote enhancement.
---

# Cutora footage quality

Use when the creator requests an editing job or a quality review of explicitly selected local footage. Read [quality runbook](../../../openspec/runbooks/footage-quality.md) for verified commands, preset definitions and source research.

1. Probe actual clips and color transfer/range/bit depth, inspect several frames and moving playback. Determine whether flicker is global luminance variation, rolling LED bands, natural lighting, camera motion or shot changes. Do not equate any luma metric with a diagnosis.
2. Offer original plus two or three fitting selectable color looks from `scripts/dev/footage_quality_presets.json`. Explain what each improves and why the source may need manual correction. Compare on the **same short shot, time, crop and sound**. Do not impose a cinematic grade on product colors or renovation evidence.
3. For an explicit SDR sample, use the local `scripts/dev/footage_quality.py suggest/preview` helper. Correct flicker only per verified affected shot; use separate optional deflicker, then gentle exposure/white balance, denoise/sharpen only if needed. No artificial detail claims. Retain the untouched comparison. Do not apply a grade across scene cuts indiscriminately.
4. Unknown HDR/HLG/10-bit, nonstandard transfer, severe rolling bands, temporal instability or unsupported rotation require a reviewed color-managed path. Do not relabel or convert automatically. Probe actually installed Resolve/Studio and its capabilities before using any advanced tool. No purchases, cloud, account actions or blind external skill installation.
5. The creator chooses the grade. Keep a versioned per-shot correction and optional brand look separately, approved sample ref/recipe, input SHA and output evidence. Reuse chosen recipe in full render only after visual checks and requested final approval. Preserve raw originals, source color integrity, timing and audio; check faces, product/material colors, clipping, ghosting, artifacts and output decode. A sharper larger file is not proof of recovered detail.
6. Reuse cached analysis/style options without extra model calls for numerical adjustments. Record actual verification and limitations. User media/artifacts remain outside Git. If local capability is missing, report unavailable and retain the original or manual reviewed route.
