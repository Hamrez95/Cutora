## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Complete RF04/06/07/08/09 and S03/S04/S05/S06: improve story and visual selection, cover/style comparisons and multi-destination export.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Reuse stable shot plan and transcript. Validate source availability, duration, cut limits, true chronology, source evidence and approved snapshot. Suggest missing shot rather than fabricate claims. Local/authorized music only, audio master and timing explicit. Compare style samples from the same material; no redundant model calls.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [RF04 / issue #4](https://github.com/Hamrez95/Cutora/issues/4) · [snapshot](../../evidence/baseline-f7ebf7c/issues/04.md)
- [RF06 / issue #6](https://github.com/Hamrez95/Cutora/issues/6) · [snapshot](../../evidence/baseline-f7ebf7c/issues/06.md)
- [RF07 / issue #7](https://github.com/Hamrez95/Cutora/issues/7) · [snapshot](../../evidence/baseline-f7ebf7c/issues/07.md)
- [RF08 / issue #8](https://github.com/Hamrez95/Cutora/issues/8) · [snapshot](../../evidence/baseline-f7ebf7c/issues/08.md)
- [RF09 / issue #9](https://github.com/Hamrez95/Cutora/issues/9) · [snapshot](../../evidence/baseline-f7ebf7c/issues/09.md)

## Evidence and missing shots

Keep the current tag baseline. First allow an optional checklist of requested shots with explicit metadata matches. Then bind each step to a source ID, hash, half-open time range and evidence or MISSING. A filename or tag is a candidate only. Validate locks and chronology outside the model.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
