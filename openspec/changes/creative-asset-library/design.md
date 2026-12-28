## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Finish CAL-001–020, S07–S09, prioritize R04 and R11 with a real Blender-to-Reel Factory vertical slice before scaling.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Maintain distinct IDs/version/hash; new robot-rig-wave must be additive, never overwrite robot-nod. Render 50 RGBA frames at 25fps and 512x512 in Blender, encode qtrle/argb alpha MOV and hashed WebP; dynamic contact sheet; verify edges on light/dark, decoder, motion and PCM. Verify imported GLB actions do not collapse into one action. Human rig needs additional body, face, pole/finger controls and reusable actions. Preserve 27 2D and 32 previous 3D loops, do not count color/speed variants as independent assets. Origin/license/attribution per file. Use synthetic references described in issue, no reproduction of protected media.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [Issue #49](https://github.com/Hamrez95/Cutora/issues/49) · [exact CAL specifications, reference descriptions and evidence](../../evidence/baseline-f7ebf7c/issues/49.md)
- [Creative build commands](../../../scripts/creative/README.md)
- [RF04 / issue #4](https://github.com/Hamrez95/Cutora/issues/4) · [snapshot](../../evidence/baseline-f7ebf7c/issues/04.md)
- [RF06 / issue #6](https://github.com/Hamrez95/Cutora/issues/6) · [snapshot](../../evidence/baseline-f7ebf7c/issues/06.md)
- [RF07 / issue #7](https://github.com/Hamrez95/Cutora/issues/7) · [snapshot](../../evidence/baseline-f7ebf7c/issues/07.md)
- [RF08 / issue #8](https://github.com/Hamrez95/Cutora/issues/8) · [snapshot](../../evidence/baseline-f7ebf7c/issues/08.md)
- [RF09 / issue #9](https://github.com/Hamrez95/Cutora/issues/9) · [snapshot](../../evidence/baseline-f7ebf7c/issues/09.md)
- [RF10 / issue #10](https://github.com/Hamrez95/Cutora/issues/10) · [snapshot](../../evidence/baseline-f7ebf7c/issues/10.md)
- [RF11 / issue #11](https://github.com/Hamrez95/Cutora/issues/11) · [snapshot](../../evidence/baseline-f7ebf7c/issues/11.md)
- [RF12 / issue #12](https://github.com/Hamrez95/Cutora/issues/12) · [snapshot](../../evidence/baseline-f7ebf7c/issues/12.md)

## Local motion reference (CAL-016/017)

Inspired by the timing analysis in NiazMorshed2007/reanimate at 3f7a55a (MIT). Independent implementation. No redistributed code or assets. Use only owned or licensed references. Read local JSON up to 2 MB in the renderer. Limit parsing to 200 layers and 256 keys per layer. Transfer 17 evenly spaced samples from first to last position key, including temporal cubic easing. Map coordinates to available placement space to keep the overlay inside the frame. Speed controls the underlying animation loop. Start and end retime the path. Sharp turns may be smoothed. Exclude parented, 3D, spatial Bezier, hold, split position and expression-driven paths. No web capture, Lottie playback, external URLs, image data, AI calls or new runtime dependencies.

## Reusable creator templates

Author offline templates on synthetic assets with Codex. Use FFmpeg, HyperFrames and Blender as appropriate. Never execute arbitrary model code in the player. Keep original assets and licenses explicit. Evaluate tracked MP4 or GIF paths only after native Lottie acceptance.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
