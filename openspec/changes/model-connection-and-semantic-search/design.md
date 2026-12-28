## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Complete RF01 and RF11 without making cloud a prerequisite; support opt-in workspace-specific semantic suggestions.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
Official PKCE and eligible model discovery after scoped approval; do not upload private text or frames without separate permission. Model output is schema-validated data. Local index with versioned fingerprints and deletable preferences; no cross-account cache.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [RF01 / issue #1](https://github.com/Hamrez95/Cutora/issues/1) · [snapshot](../../evidence/baseline-f7ebf7c/issues/01.md)
- [RF11 / issue #11](https://github.com/Hamrez95/Cutora/issues/11) · [snapshot](../../evidence/baseline-f7ebf7c/issues/11.md)

## Reject unsupported matches

Prefer exact normalized words, project-approved aliases and number constraints. Compare optional vectors in a top-three shortlist. Use local vision only on selected ambiguous frames. Keep one named field per step with explicit MISSING. Treat generated identifiers as untrusted.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.
