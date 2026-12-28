## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Complete RF10 and S02/S05. Improve actual transcription, timing and native visual review while retaining clean audio.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Keep raw ASR separate from corrected transcript. Map words to output timeline under trims, speed, reorders, fades and silent sections. Compare phrase/color/fill from same cut, use real mixed text. Evaluate target on manually marked fixture (at least 45/50 words start error <200 ms), separately report text errors per minute.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [RF10 / issue #10](https://github.com/Hamrez95/Cutora/issues/10) · [snapshot](../../evidence/baseline-f7ebf7c/issues/10.md)

## Verifiable Persian terms

Preserve raw timing and approved corrections separately. Normalize Persian digits and units for matching only. Keep spoken and visible evidence distinct. Subtitle appearance must reuse the cut.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
