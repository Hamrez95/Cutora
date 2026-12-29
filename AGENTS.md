# Cutora: repository instructions

## Model recommendation and usage
Before implementation, group up to three ready tasks and tell Hamidreza in Persian which available model and effort are sufficient, why, and when to escalate. Suggest Luna for routine changes and Sol Medium for multi-file logic if available and suitable. Never silently switch. Follow [OpenSpec context](openspec/context.md) on every ticket, including new ones. For cross-file dependency questions, use the pinned local [Graphify runbook](openspec/runbooks/graphify-local.md) first: `python scripts/dev/graphify_local.py`, then scoped `explain` or `path`. Reuse the graph; verify edges in source. Use focused tests and small synthetic fixtures. Track model calls per video separately from developer quota.

## OpenSpec workflow

- **Current delivery order (D13 / #79):** prioritize `openspec/changes/embedded-codex-director/tasks.md` CD01–CD14, with native Windows acceptance/launch #12 in parallel. Implement only RF/CAL dependency slices necessary for the first working in-app director. Continue LE01–LE06 as secondary development after CD14, measuring quality and actual usage; do not start recurring background work or claim token savings from attempts.

- Read [OpenSpec README](openspec/README.md). Use project-scoped generated skills and the pinned official CLI 2.4.2. Specs are current contracts; open changes are proposed deltas, tasks and concrete acceptance. Preserve GitHub issue IDs (RF/CAL/T/S). Never archive until task acceptance is proven; update status/evidence on every slice.
- Historical documents in `openspec/evidence/baseline-f7ebf7c/` are verbatim provenance, not active instructions. Do not restore a parallel SDD tree.

## Start and authority

- Read `START.md`, `openspec/context.md`, `openspec/status.md`, then only the relevant spec and active change in `openspec/`.
- The human's latest instruction wins. Current handoff instructions supersede historical review-only STOP statements in `openspec/evidence/` when the human asks to execute START on the target PC.
- This repository contains an implemented desktop app as well as planning and historical concept mockups. Check openspec/status.md for verified functionality; never present plans as implementation.
- Keep UI and user-facing reports in natural Persian; product name is Cutora / کاتورا. Existing mockups retain the old HomeVlog Studio label as historical design references.

## Scope and autonomy

- On an authorized START run, implement the bounded personal Windows release through active OpenSpec change milestones, including tests and installer; do not stop after scaffolding or a single spike merely to request the same approval again.
- Use observed hardware and the current repository state. Do not hardcode paths, drive letters, credentials, machine usernames, GPU availability, or the source machine's capacity figures.
- Keep the app local-first. No paid services, subscriptions, license purchases, public deployment, social publishing, account messaging, or private-media upload without specific human authorization.
- DaVinci is the main editor for handoff; Reel Factory renders local approved reels independently. Do not build a competing general-purpose NLE or social automation platform.
- Resolve integration is capability-based. Unsupported functionality must be visibly unavailable with a genuine fallback; never return fake success or pretend to control Resolve.

## Data safety

- Camera/card/external source is read-only by default. Ingest, categorization, AI and background jobs must never delete or overwrite originals.
- Copy, archive, working copy, backup, relocation and restore are different operations. Implement the `openspec/specs/media-storage/spec.md` and `media-ingest` contracts, including preview, checksums, replica state, cancellation and recovery.
- Exact dedupe uses whole-file content hash. A redundant filename, similar video, quick hash or AI tag is never enough to remove data.
- Release of an old original after a relocation requires a clear per-operation human authorization, verified destination and the independent retained copy required by the spec. Missing backup may allow safe copy, but must prevent destructive cleanup.
- Never recursively delete computed user paths. Cache cleanup is confined to resolved app-owned paths and must reject traversal, symlinks/reparse escapes and archive roots.
- Never use real originals for corruption, interruption or delete tests. Use synthetic fixtures or disposable authorized copies.
- Media and personal catalogs stay outside the repository. Do not commit real footage, source manifests, secrets, models, render output or local machine state.

## Engineering and verification

- Baseline: Electron + React + TypeScript + Node + SQLite + FFmpeg/FFprobe. Processing and database work stay outside the renderer; IPC and process arguments must be validated.
- Inspect existing code/instructions before edits. Preserve unrelated work. Use narrow commits; never force-push or rewrite remote history without explicit permission.
- Choose compatible supported versions using current official docs at implementation time; pin dependencies and binary provenance. Test native SQLite ABI and clean-machine installation early.
- Import/transfer state is durable, journaled and idempotent. Filesystem operations and SQLite transactions are not magically one atomic transaction; implement reconciliation.
- A green status must correspond to verified observable state. Keep `copy_verified`, `backup_verified`, `offline`, `pending`, `failed`, `unknown` and `needs_review` distinguishable.
- Check integrity separately from media decodability. Hardware acceleration needs runtime probing and a working CPU fallback.
- Keep heavy work off the UI thread; use bounded queues, virtualized media grids and on-demand proxies.
- Every completed milestone requires relevant real tests and evidence. Record pass/fail/not-run honestly; no demo-only completion, simulated progress or fake integrations.

## Handoff

- Update `openspec/status.md` after meaningful progress and before ending a session: exact next action, completed acceptance IDs, tests, failures, versions, artifact paths and blockers.
- Put current decisions in `openspec/context.md`; preserve historical evidence rather than silently changing the meaning of earlier research.
- A context limit is not completion. Resume from openspec/status.md; do not repeat finished work or reopen settled questions without new evidence.
