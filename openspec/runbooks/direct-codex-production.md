# Direct Codex production — bridge while Cutora's autonomous engine matures

Use the project-scoped `$cutora-direct-edit` skill for an actual local editing request, including while native Electron is unavailable. This route is not a second application and does not change current product architecture. The agent directs real local editing tools from an explicit brief; the app's autonomous engine can continue development independently. No claim that every reference style or Resolve API already works.

## Starting a job
Open the Cutora project in Codex on the Windows machine, fetch latest main without disrupting active development, and request:
> Use $cutora-direct-edit. My selected source folder or files are [explicit path]. My brief is [objective, audience and desired outputs]. Produce a short preview with editable cut, captions, color and motion options, and ask for approval of the chosen version before rendering final outputs. Keep originals read-only.

If the media library UI works, an existing local director handoff may be used instead ([reference workflow](reference-style-workflow.md)). From repo root validate the exact request and media with:
```powershell
node scripts/inspect-director-job.mjs "<path-to-director-job.json>" --verify-media
```
This verifies a request, not the editor connection. If the UI is unavailable, the user can give Codex explicit selected file paths or one authorized folder. Do not enumerate unrelated drives or personal media. Keep all work outside Git (local scratch project or designated output directory).

## One video workflow
1. Inspect source duration, audio tracks, availability and actual footage. Capture SHA-256 for originals. Make a compact time-coded source/shot map, local audio analysis and transcript. Avoid sending media or transcript to remote services.
2. Build three creative directions when requested from real footage evidence. Missing required footage: record list, alternate story, or disclosed conceptual motion. Do not fabricate before/after, price or claims. Reuse verified source ranges and ASR across styles.
3. Produce 6–10 second samples from the same material, using tested local FFmpeg/Blender, available creative pack, or a probed Resolve/Fusion integration. The creator selects style and edits. For local motion recipes see [creative README](../../scripts/creative/README.md); inspect actual rendered frames. Avoid adding music unless the user has supplied or explicitly authorized suitable tracks.
4. Save an editable cut manifest and the exact reviewed preview. After explicit approval, render requested aspect ratios/quality, captioned and clean variants with original audio, separate SRT/VTT, cover and title/caption/hashtags. Check full decode, time, readable Persian including mixed Latin/numbers, PCM expectations and original SHA unchanged. If a render fails, retry only failed outputs.
5. Present files and concise evidence. No automatic social publishing. Keep local reusable style notes separate by brand; feed general lessons and nonprivate reproducible findings back to relevant OpenSpec tasks.

## Suggested project structure (outside repo)
```text
<job-root>/
  brief.md
  source-map.json
  transcript-raw.json
  transcript-reviewed.json
  edit-plan.json
  previews/
  approved/
  outputs/
  evidence.json
```

These files are a human/agent handoff contract, not a demand to invent new runtime behavior. Preserve exact selected preview/version, source hash, timing and commands; keep private content outside Git. Existing current installer and source files remain unchanged. Mark actual GUI/Resolve acceptance separately. TinyASR is a candidate for later production use after a real comparison; see [local ASR probe](tinyasr-local.md).
