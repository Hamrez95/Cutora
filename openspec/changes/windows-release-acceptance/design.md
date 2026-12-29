## Context
Baseline: f7ebf7cde4b7474461fdcb75ad7676fdbfb28ed8. See [current status](../../status.md) and [historical evidence](../../evidence/README.md). Code and issue references below are authoritative for implementation, not evidence that pending tasks have passed.

## Goals / Non-Goals
Prove actual latest-main GUI and clean install, resolve environment failures, confirm user journeys.
Keep the workflow local-first, narrow commits and synthetic fixtures. Do not equate scripted checks with native GUI acceptance.

## Decisions
First run unmodified pinned Electron in a normal isolated Windows desktop; record exact exit and application event logs, GPU, OS and permissions. Do not disable OS security or weaken file-safety checks. Use clean test profile, scratch media, current sources and offline pinned dependencies. Test install separately after application behavior passes.

## Risks / Trade-offs
Test only affected routes first, preserve original hashes and reviewed outputs, report actual PASS / FAIL / NOT RUN, and continue unaffected tasks if a platform gate blocks progress.

## Migration Plan
Read the relevant base specs, implement incrementally, validate concrete acceptance, sync deltas only when supported, archive only when every required task is complete. Record exact commit, OS/tool versions, commands and evidence in status/evidence.

## References
- [RF12 / issue #12](https://github.com/Hamrez95/Cutora/issues/12) · [snapshot](../../evidence/baseline-f7ebf7c/issues/12.md)
- Prior precise Windows commands: [runbook](../../runbooks/reel-factory-windows.md).

## Native creator session

Compare clean pinned Electron with the exact packaged binary in isolated profiles. Capture exit, logs, GPU, OS and runtime ABI. Keep application security and real profiles untouched.

Verify with synthetic material before enabling this in normal projects. Keep prior recipes readable. On unavailable inputs preserve the last reviewed version and explain the blocked step.

## Windows fallback

Use a separately compiled WPF client against the existing isolated worker for local portrait editing. Bind approval to the preview, manifest and plan. Keep automated delivery outside the interactive build. This trial does not replace full acceptance.
