# OpenSpec workflow for Cutora

Official framework: [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) · [concepts](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md). Version pinned for migration: **2.4.2**. The official CLI generated project-scoped Codex skills and default spec-driven schema; this is not a custom imitation.

## Start here

1. [Current decisions and architecture](context.md), [current progress and next actions](status.md).
2. Read the capability in [specs/](specs/) and the selected change in [changes/](changes/). Do not reread all historical documents.
3. For cross-file dependency questions use the [local Graphify runbook](runbooks/graphify-local.md), not broad repeated repository scans.
4. Propose, design, delta spec and tasks → implement → test → archive. Archive merges delta into the current spec. No pending task may be marked complete simply because code exists. See [retained evidence and source mapping](evidence/README.md).

## Install and use

Node is already a Cutora development prerequisite. Install the pinned CLI outside app runtime dependencies:

```powershell
$env:OPENSPEC_TELEMETRY = '0'
npm install -g @fission-ai/openspec@2.4.2
openspec --version
openspec list
openspec list --specs
openspec validate --all --strict
openspec status --change creative-asset-library
```

The generated project skills live at `.agents/skills/` (Codex). Use the generated skills in your development session: `$openspec-explore`, `$openspec-propose`, `$openspec-apply-change`, `$openspec-update-change`, `$openspec-sync-specs`, `$openspec-archive-change`. In environments without skill discovery, the same standard files/CLI work. Do not rerun init or update unnecessarily; verify diffs when upgrading CLI.

New change: `openspec new change <kebab-case-name>`, fill proposal/design/spec delta/tasks using official schema; `openspec validate <name> --strict`. When fully accepted and reviewed, `openspec archive <name> --yes` merges approved deltas into specs and preserves history. Never use --skip validation or archive partially passed work. For a doc-only change do not invent product behavior. If a capability is proven incrementally, split its delta or document partial implementation instead of archiving the whole broad change.

| Layer | Authority |
|---|---|
| specs/*/spec.md | Current observable requirements/contracts, not blanket release acceptance |
| changes/*/{proposal,design,tasks,specs} | Active, pending work + concrete criteria |
| changes/archive/ | Completed changes only |
| context.md | Current product decisions / architecture / guardrails |
| status.md, evidence/ | Verification and exact baseline, no parallel active backlog |
| runbooks/ | Operational reproducibility |
| ../docs/design, ../docs/USER_GUIDE.fa.md | Visual resources and human-facing guide |

## Active changes

| Priority | Change | IDs |
|---|---|---|
| P0 | [windows-release-acceptance](changes/windows-release-acceptance/) | RF12, S00, T09–11 |
| P0 | [creative-asset-library](changes/creative-asset-library/) | CAL-001–020, S07–09 |
| P0 | [media-hardening](changes/media-hardening/) | T01–06, T09–11 |
| P0 | [workspace-and-job-reliability](changes/workspace-and-job-reliability/) | RF02/03/05, S01 |
| P0/P1 | [reel-story-and-review](changes/reel-story-and-review/) | RF04/06/07/08/09, S03–06 |
| P0/P1 | [persian-caption-quality](changes/persian-caption-quality/) | RF10, S02/S05 |
| P0/P2 | [model-connection-and-semantic-search](changes/model-connection-and-semantic-search/) | RF01/RF11 |
| P1 | [resolve-and-local-production](changes/resolve-and-local-production/) | T07/T08 |

GitHub issues remain external tracker identities, not duplicate requirements. Closed from checklists only after evidence; all 13 tracked issues were open at migration.
