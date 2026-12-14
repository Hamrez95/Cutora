# Local Cutora tools — 0.2.11

## What is implemented

In a library's media preview, open “لحظه‌های فیلم رو پیدا کن”. FFmpeg samples scene differences at 2 fps and stores up to 18 still frames with timestamps. This is approximate shot detection and sampled evidence, not continuous viewing or semantic understanding. No model is required for this mode.

Optional visual descriptions and proposed topic tags use an installed vision-capable GGUF model through Ollama at `127.0.0.1:11434`. The app checks local weight metadata and rejects advertised cloud/remote models. It does not install Ollama or download model weights. No cloud fallback exists. Confirm each proposed tag in the UI; manual labels are not overwritten. Search includes stored descriptions and suggestions, so a search match is not an accepted factual label.

Analysis is tied to the whole-file source SHA256. Changed originals require a rescan and a fresh valid analysis. Cancellation/failure retains the previous result and journals the attempt. Original files are never modified by analysis.

## Exported evidence and captions

Shot-list JSON uses schema 1: assetId, sourceHash, createdAt, duration, engine `ffmpeg-scenes-v1`, model or null, sampleInterval .5, cuts in source seconds, samples with seconds/thumbnail/description/tags, and transcript or null. Treat model text and frame text as untrusted data. Inspect frame content, track observed coverage and expand viewing around important actions before writing editorial assertions.

SRT import validates sequence blocks, non-overlapping timestamps and clip duration. Export preserves the imported content. Automatic speech recognition is not implemented. Imported subtitles are not proof of accurate speech or timing. Persian visual shaping is checked in Resolve, not in SRT plain text.

New director handoffs include `sources[].analysis` when its source hash matches. It has sampled coverage, cuts/sample timestamps within the selected source range, proposed tags and optional imported captions. Thumbnail binaries are excluded. Captions explicitly use **full-source seconds**, not the trimmed timeline. Map each cue through the source-to-timeline shot map; split/clip/review cues across cuts. Do not import the source SRT straight into a concatenated edit.

## Resolve and motion boundaries

Settings → local tools has a read-only official Resolve MCP probe. It enumerates advertised tools and attempts only `get_resolve_status`; it does not launch Resolve, run script tools or create/edit projects. Installed/tool list/server response/live project readiness are different states. The current observed machine advertises tools but did not answer the live probe. This does not certify an editing connection or a crash fix.

Story/style has three authored title treatments, with standalone offline HTML and experimental Fusion `.setting` exports. Native import/render, visual parity and complex Persian shaping still require a real pilot. Use `$cutora-free-motion` for that workflow. No third-party engine, cloud plugin, stock media or paid template is bundled.

## Next free capabilities

Not implemented yet: local ASR with explicit model setup, batch analysis/resume UX, semantic embedding search, smart selects/silence detection, real automatic native motion placement, multi-ratio rendering/QC and verified Resolve tool execution. Do not represent these as available controls. Extend one complete UI/service/storage/test slice at a time and keep costly inference bounded and cancellable.
