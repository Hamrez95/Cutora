## 1. Implementation and acceptance

Partial [project read isolation](../../evidence/project-85.md) for RF02/RF05. Full workspace migration and queue acceptance remain open.

- [ ] 1.1 RF02: history UI and durable context on restart, legacy unknown counts and bounded queries.
- [ ] 1.2 RF03/S01: cancel, pause, reopen mid-stage with verified checkpoints and idempotent outputs.
- [ ] 1.3 RF05: review project ownership and atomic reservation; test two jobs for last slot, expiry/error, old unknown and per-video caps.
- [ ] 1.4 S01/CAL-014: four local workspaces with same names/tags, brand data and caches isolated; migration backup, rollback and paths/reparse protection.

## 2. Completion

- [ ] 2.1 Record exact evidence and remaining limitations; review delta against actual behavior; validate strictly; archive only after acceptance.

## Creator acceptance · RF05

- [ ] RF05-A Exercise contention, cancellation and restart with two projects sharing filenames. Check atomic final slot and legacy unknown usage.
- [ ] RF05-B Verify style-only changes consume zero editing attempts and cache eviction cannot affect another workspace.
