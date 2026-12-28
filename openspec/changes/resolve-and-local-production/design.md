## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Finish T07/T08 and remaining local Content Studio handoff; avoid building a general NLE or social scheduler.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Probe real installed edition/version and permitted local methods; if unsupported provide manual bundle. Exercise local handoff on synthetic media only; demonstrate editable project and deliverables, no account connection or publication.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [Resolve runbook](../../runbooks/resolve-integration.md) · [original implementation plan](../../evidence/baseline-f7ebf7c/docs/implementation/PLAN.md)

## Independent destination review

Share immutable source evidence across editions. Store framing, hook, cover, captions and approval per version. Probe Resolve edition before offering editable interchange. Keep a reference render and report transfer losses.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
