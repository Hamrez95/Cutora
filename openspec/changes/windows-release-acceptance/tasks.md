## 1. Implementation and acceptance

[Three-shot local edit](../../evidence/tinyasr-edit-flow.md). PASS separate Windows profile, real desktop approval, mixed frame rate HEVC inputs, verified 1080p delivery, cover, SRT/VTT and unchanged source checksums. Full acceptance remains open.

[Windows desktop confirmation](../../evidence/tinyasr-edit-flow.md). PASS real native approval on a single synthetic source, corrected Persian subtitles, exactly one revised final, PCM and SHA. Full release and timed speech acceptance remain open.

[Windows native follow-up](../../evidence/tinyasr-edit-flow.md). Original Electron/React UI with isolated four-clip catalog, single synthetic video, cinematic preview, TinyASR, corrected captions, cancel and approval through real IPC with simulated native response. Manual native dialog and full release acceptance remain open.

Partial [#85 extracted installer checks and disposable trial](../../evidence/rc85.md). Native acceptance remains blocked.

- [ ] 1.1 RF12/S00/T09: fetch latest main; verify repo, local dirty state, runtime, native ABI, GPU and clean profile; test unmodified Electron and diagnose 0x80000003. Previous Try-Cutora-61 is not latest.
- [ ] 1.2 RF12: in actual UI tag four fixture clips (mixed fps, silent and Persian speech), create three drafts, seek, revise and approve just one; inspect decode, preview/final and original SHA.
- [ ] 1.3 CAL-016/017: install verified offline pack, inspect picker/search/thumbnail, add/remove/reorder/retime layers and observe preview/final; do not claim new Blender assets available before integration.
- [ ] 1.4 T09/T11: retry hard-link rename and junction failures, physical independent disk assertions, offline and CPU fallback; record NOT RUN if permissions/hardware unavailable.
- [ ] 1.5 T10/RF12: build installer from current tested main; verify checksums, ASAR, native SQLite and included FFmpeg; install/upgrade/uninstall in separate clean machine/profile if available; do not replace user install.
- [ ] 1.6 Human review Persian readability, motion and audio; provide actual app screenshot and synthetic sample, not mockup.

## 2. Completion

- [ ] 2.1 Record exact evidence and remaining limitations; review delta against actual behavior; validate strictly; archive only after acceptance.

## Creator acceptance · RF12

- [ ] RF12-A Run a normal-desktop launch and collect actual picker and seek screenshots with matching recipe and source hashes.
- [ ] RF12-B Compare active editing minutes and render wait separately across renovation, food and product. Pilot goal 30% less median active time with no new critical errors.

Retired 1.7 per user direction. The WPF experiment is historical only. Continue 1.1 and 1.2 in the original application.
