## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Finish T01–T06, T09–T11 and explicit safe media contract.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Keep Asset/Occurrence/Replica/Derivative identifiers independent. Reconcile journal and file publication; acquire physical disk identity; use readback and independent verification; test only scratch copies. Never implement destructive fallback for permissions.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [Full legacy media contract](../../evidence/baseline-f7ebf7c/docs/specs/MEDIA_WORKFLOWS.md) · [T01–T11](../../evidence/baseline-f7ebf7c/docs/implementation/TASKS.md)

## Private proxy inspection

Sample proxy frames around scene changes using source timestamps. Keep only the minimum cache under project ownership. Invalidate on digest or decoder changes.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
