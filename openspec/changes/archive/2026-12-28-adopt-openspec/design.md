## Context
Brownfield repository main f7ebf7c; former docs split across planning, implementation, decisions, references, research and specs, with historic conflicts.

## Goals / Non-Goals
Keep verified current behavior separate from future deltas and preserve evidence. Do not rewrite application code or claim full functionality.

## Decisions
Official @fission-ai/openspec 2.4.2 default spec-driven schema; project-scoped Codex skills. Preserve entire old source corpus in immutable-in-practice historical evidence, retain visual and user docs as non-SDD assets, update current agent entrypoints. Issue #1–12 and #49 IDs and original source text preserved, checked tasks only where directly evidenced. No fabricated historical archived changes.

## Risks / Trade-offs
Archived context can contain outdated instructions; read only when needed. GitHub links to old main paths should point via migration index or immutable baseline. Broad active changes may be split into narrow fully accepted changes before archive.

## Migration Plan
Validate all specs and active changes using official CLI, verify historical file bytes, check current local links and source diff. Archive this completed migration only.
