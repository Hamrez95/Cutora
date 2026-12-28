## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Complete RF02, RF03, RF05 and S01. Preserve existing ledger and independent ownership.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Use workspace/project ownership in paths, jobs, caches and reservations. Reserve attempts atomically, distinguish unknown legacy data, never mislabel counts as billing. Separate development quota from app usage. Make retries idempotent and avoid repeating uncertain calls.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [RF02 / issue #2](https://github.com/Hamrez95/Cutora/issues/2) · [snapshot](../../evidence/baseline-f7ebf7c/issues/02.md)
- [RF03 / issue #3](https://github.com/Hamrez95/Cutora/issues/3) · [snapshot](../../evidence/baseline-f7ebf7c/issues/03.md)
- [RF05 / issue #5](https://github.com/Hamrez95/Cutora/issues/5) · [snapshot](../../evidence/baseline-f7ebf7c/issues/05.md)
- [S01/V2](../../evidence/baseline-f7ebf7c/docs/planning/CUTORA_STUDIO_V2.md)

## Bounded local analysis

Start with one heavy job per device. Cache analysis by workspace, source hash, range, model and settings. Separate cut and presentation keys. Record attempts separately from billing and development quota.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
