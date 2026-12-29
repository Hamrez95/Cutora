---
name: cutora-direct-edit
description: Produce reviewed reels, shorts or long videos from explicitly selected local footage using Codex directly, without depending on the Cutora Electron UI or unfinished autonomous engine. Use for actual content production, not ordinary Cutora application development.
---

# Cutora direct production

Use this route only when the creator has requested an editing job. It is independent of the app release and shares Cutora's asset/style standards. Read [direct production runbook](../../../openspec/runbooks/direct-codex-production.md). If an existing director-job.json is supplied, use its exact approved version and inspect it with scripts/inspect-director-job.mjs; otherwise work from an explicit source selection and brief outside Git.

- Preserve source media, keep work/output in a separate local project, and inspect actual footage and sound. No broad scans, private uploads, account actions, paid services or publishing.
- Build a short reviewed story plan with real source time ranges, missing shots and three D11 alternatives. For silence, never fabricate speech. For a graphical reconstruction, clearly disclose that it is an illustration.
- Use locally available FFmpeg/Resolve/Blender, existing creative recipes and approved fonts/styles. Probe actual installed capabilities; do not pretend Resolve or a template renders if it is unavailable. Use locally authored or explicitly authorized visual/audio assets, never recreate another creator's protected media.
- Before grading or rendering, use [cutora-footage-quality](../cutora-footage-quality/SKILL.md): inspect lighting, color, flicker, noise and resolution, suggest comparable original/grade preset samples, and apply only the chosen correction. Preserve natural colors and read-only originals.
- Transcribe once and retain raw time-coded output. For the new TinyASR evaluation, follow [TinyASR probe](../../../openspec/runbooks/tinyasr-local.md); it is not the default production ASR yet. Use a proven locally installed transcription route while it is evaluated.
- Preview a representative short sample with original audio and selected style; allow the creator to revise or explicitly approve final exports. Keep an editable plan, source hashes and render commands. Deliver only requested videos, subtitles, cover and publication metadata; no automatic post.
- Keep production work separate from development. Record reusable workflow improvements without placing private footage, transcripts, thumbnails or paths in the code repository.
